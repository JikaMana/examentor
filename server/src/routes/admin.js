import { Router } from "express";
import { z } from "zod";
import {
  Alert,
  Assignment,
  Attendance,
  Class,
  MockDef,
  Parent,
  Settings,
  Student,
  StudentPayment,
  SubjectClass,
  Submission,
  TestDef,
  TestResult,
  Tutor,
  User,
} from "../models.js";
import { wrap, bad, conflict, notFound } from "../errors.js";
import { requireRole } from "../middleware/auth.js";
import { hashToken, randomToken } from "../lib/tokens.js";
import { sendEmail } from "../lib/email.js";
import { inviteEmail } from "../lib/templates.js";
import { clientUrl } from "../config.js";
import { startOfWeek, weekOf, weekStart } from "../lib/dates.js";
import { buildDataset, loadSettings } from "../services/dataset.js";
import { sendReport } from "../services/reports.js";
import { runJobs } from "../services/jobs.js";
import {
  currentBillingPeriod,
  effectiveSubjects,
} from "../lib/billing.js";
import {
  createFinanceWorkbook,
  ensureStudentPayments,
  getFinanceData,
  isValidBillingPeriod,
} from "../services/finance.js";

export const router = Router();
router.use(requireRole("admin"));

const parse = (schema, data) => {
  const r = schema.safeParse(data);
  if (!r.success) throw bad(r.error.issues[0].message);
  return r.data;
};
const email = z
  .string()
  .trim()
  .email("Enter a valid email.")
  .transform((s) => s.toLowerCase());
const dateStr = z.coerce.date({ invalid_type_error: "Enter a valid date." });

async function invite(user, who) {
  const token = randomToken();
  user.inviteTokenHash = hashToken(token);
  user.inviteExpires = new Date(Date.now() + 7 * 864e5);
  await user.save();
  const link = `${clientUrl()}/invite/${token}`;
  const r = await sendEmail({
    to: user.email,
    ...inviteEmail({ name: user.name, link, who }),
    kind: "invite",
  });
  return { name: user.name, email: user.email, link, emailStatus: r.status };
}

// ---------- students ----------
const studentBody = z.object({
  name: z.string().trim().min(2, "Enter the student name."),
  email,
  phone: z.string().trim().optional().default(""),
  parentName: z.string().trim().optional().default(""),
  parentPhone: z.string().trim().optional().default(""),
  reportEmail: email,
  subjects: z.array(z.string()).min(1, "Choose at least one subject."),
  plan: z.string().trim().default("Full JAMB Package"),
});

async function syncFutureClasses(student) {
  const sid = String(student._id);
  const now = new Date();
  const subjects = student.active ? effectiveSubjects(student) : [];
  const existing = await SubjectClass.find({ studentIds: sid });
  const existingSubjects = new Set(existing.map((item) => item.subject));
  const choices = [];
  for (const subject of subjects.filter((item) => !existingSubjects.has(item))) {
    for (const slot of ["class1", "class2"]) {
      await SubjectClass.updateOne(
        { subject, slot },
        { $setOnInsert: { studentIds: [] } },
        { upsert: true },
      );
    }
    const available = await SubjectClass.findOne({
      subject,
      studentIds: { $exists: true },
      $expr: { $lt: [{ $size: "$studentIds" }, 10] },
    }).sort({ slot: 1 });
    if (!available)
      throw conflict(`Both ${subject} classes are full. Add capacity first.`);
    choices.push({ subject, slot: available.slot });
  }

  const added = [];
  for (const choice of choices) {
    const updated = await SubjectClass.findOneAndUpdate(
      {
        ...choice,
        studentIds: { $ne: sid },
        $expr: { $lt: [{ $size: "$studentIds" }, 10] },
      },
      { $addToSet: { studentIds: sid } },
      { new: true },
    );
    if (!updated) {
      if (added.length)
        await SubjectClass.updateMany(
          { subject: { $in: added }, studentIds: sid },
          { $pull: { studentIds: sid } },
        );
      throw conflict(
        `A ${choice.subject} class filled up while the student was being registered. Try again.`,
      );
    }
    added.push(choice.subject);
  }

  await SubjectClass.updateMany(
    { studentIds: sid, subject: { $nin: subjects } },
    { $pull: { studentIds: sid } },
  );
  await Class.updateMany(
    { start: { $gt: now }, studentIds: sid },
    { $pull: { studentIds: sid } },
  );
  const enrollments = await SubjectClass.find({ studentIds: sid });
  for (const enrollment of enrollments)
    await Class.updateMany(
      {
        subject: enrollment.subject,
        slot: enrollment.slot,
        start: { $gt: now },
      },
      { $addToSet: { studentIds: sid } },
    );
}

async function moveStudentSlot(student, subject, slot) {
  if (!effectiveSubjects(student).includes(subject))
    throw bad("That subject is not on this student's plan.");
  for (const target of ["class1", "class2"]) {
    await SubjectClass.updateOne(
      { subject, slot: target },
      { $setOnInsert: { studentIds: [] } },
      { upsert: true },
    );
  }
  const sid = String(student._id);
  const target = await SubjectClass.findOne({ subject, slot });
  if (!target.studentIds.includes(sid)) {
    const updated = await SubjectClass.findOneAndUpdate(
      {
        subject,
        slot,
        studentIds: { $ne: sid },
        $expr: { $lt: [{ $size: "$studentIds" }, 10] },
      },
      { $addToSet: { studentIds: sid } },
      { new: true },
    );
    if (!updated)
      throw conflict(`${slot === "class1" ? "Class 1" : "Class 2"} is full.`);
  }
  await SubjectClass.updateOne(
    { subject, slot: slot === "class1" ? "class2" : "class1" },
    { $pull: { studentIds: sid } },
  );
  await Class.updateMany(
    { subject, slot, start: { $gt: new Date() } },
    { $addToSet: { studentIds: sid } },
  );
  await Class.updateMany(
    { subject, slot: slot === "class1" ? "class2" : "class1", start: { $gt: new Date() } },
    { $pull: { studentIds: sid } },
  );
}

router.post(
  "/students",
  wrap(async (req, res) => {
    const b = parse(studentBody, req.body);
    const settings = await loadSettings();
    const bad_ = b.subjects.filter((s) => !settings.subjects.includes(s));
    if (bad_.length) throw bad(`Unknown subject: ${bad_[0]}`);
    if (
      /^full jamb/i.test(b.plan) &&
      (b.subjects.length !== 4 || !b.subjects.includes("English"))
    )
      throw bad("The Full JAMB Package requires English and exactly three other subjects.");
    if (new Set(b.subjects).size !== b.subjects.length)
      throw bad("Choose each subject only once.");
    for (const subject of effectiveSubjects({ plan: b.plan, subjects: b.subjects })) {
      for (const slot of ["class1", "class2"]) {
        await SubjectClass.updateOne(
          { subject, slot },
          { $setOnInsert: { studentIds: [] } },
          { upsert: true },
        );
      }
      const available = await SubjectClass.findOne({
        subject,
        studentIds: { $exists: true },
        $expr: { $lt: [{ $size: "$studentIds" }, 10] },
      });
      if (!available)
        throw conflict(`Both ${subject} classes are full. Add capacity first.`);
    }
    if (await User.exists({ email: b.email }))
      throw conflict("An account with the student email already exists.");

    let parent = await Parent.findOne({ email: b.reportEmail });
    const invites = [];
    if (!parent) {
      if (!b.parentName) throw bad("Enter the parent name.");
      if (await User.exists({ email: b.reportEmail }))
        throw conflict("That report email already belongs to another account.");
      parent = await Parent.create({
        name: b.parentName,
        phone: b.parentPhone,
        email: b.reportEmail,
      });
      const pu = await User.create({
        role: "parent",
        refId: String(parent._id),
        name: parent.name,
        email: parent.email,
      });
      invites.push(await invite(pu, b.name));
    }
    const student = await Student.create({
      name: b.name,
      email: b.email,
      phone: b.phone,
      parentId: String(parent._id),
      subjects: b.subjects,
      plan: b.plan,
    });
    await syncFutureClasses(student);
    await ensureStudentPayments(currentBillingPeriod());
    const su = await User.create({
      role: "student",
      refId: String(student._id),
      name: student.name,
      email: student.email,
    });
    invites.push(await invite(su));
    res
      .status(201)
      .json({
        student: student.toJSON(),
        parent: parent.toJSON(),
        invites,
        linkedExistingParent: invites.length === 1,
      });
  }),
);

router.post(
  "/students/:id/approve",
  wrap(async (req, res) => {
    const student = await Student.findById(req.params.id);
    if (!student) throw notFound("Student not found.");
    if (student.registrationStatus !== "pending")
      throw bad("This student registration has already been reviewed.");

    const user = await User.findOne({
      role: "student",
      refId: String(student._id),
    });
    if (!user) throw notFound("Student account not found.");
    const parent = await Parent.findById(student.parentId);
    if (!parent) throw notFound("Parent or guardian record not found.");

    student.registrationStatus = "approved";
    student.active = true;
    await syncFutureClasses(student);
    await ensureStudentPayments(currentBillingPeriod());
    await student.save();
    user.approved = true;
    user.active = true;
    await user.save();

    const invites = [await invite(user)];
    let parentUser = await User.findOne({
      role: "parent",
      refId: String(parent._id),
    });
    if (!parentUser) {
      parentUser = await User.create({
        role: "parent",
        refId: String(parent._id),
        name: parent.name,
        email: parent.email,
      });
      invites.push(await invite(parentUser, student.name));
    }

    res.json({ student: student.toJSON(), invites });
  }),
);

router.patch(
  "/students/:id",
  wrap(async (req, res) => {
    const b = parse(
      z.object({
        name: z.string().trim().min(2).optional(),
        phone: z.string().trim().optional(),
        subjects: z.array(z.string()).min(1).optional(),
        plan: z.string().trim().optional(),
        active: z.boolean().optional(),
        parentPhone: z.string().trim().optional(),
        parentName: z.string().trim().min(2).optional(),
      }),
      req.body,
    );
    const student = await Student.findById(req.params.id);
    if (!student) throw notFound("Student not found.");
    const plan = b.plan || student.plan;
    const subjects = b.subjects || student.subjects;
    if (
      /^full jamb/i.test(plan) &&
      (subjects.length !== 4 || !subjects.includes("English"))
    )
      throw bad("The Full JAMB Package requires English and exactly three other subjects.");
    if (new Set(subjects).size !== subjects.length)
      throw bad("Choose each subject only once.");
    if (b.name) student.name = b.name;
    if (b.phone != null) student.phone = b.phone;
    if (b.plan) student.plan = b.plan;
    if (b.subjects) student.subjects = b.subjects;
    if (b.active != null) student.active = b.active;
    if (b.subjects || b.plan || b.active != null) {
      await syncFutureClasses(student);
    }
    await student.save();
    if (b.subjects || b.plan || b.active != null)
      await ensureStudentPayments(currentBillingPeriod());
    await User.updateOne(
      { role: "student", refId: String(student._id) },
      {
        ...(b.name ? { name: b.name } : {}),
        ...(b.active != null ? { active: b.active } : {}),
      },
    );
    if (b.parentPhone != null || b.parentName)
      await Parent.updateOne(
        { _id: student.parentId },
        {
          ...(b.parentPhone != null ? { phone: b.parentPhone } : {}),
          ...(b.parentName ? { name: b.parentName } : {}),
        },
      );
    res.json({ student: student.toJSON() });
  }),
);

router.patch(
  "/students/:id/slot",
  wrap(async (req, res) => {
    const b = parse(
      z.object({
        subject: z.string().trim().min(2),
        slot: z.enum(["class1", "class2"]),
      }),
      req.body,
    );
    const student = await Student.findById(req.params.id);
    if (!student) throw notFound("Student not found.");
    if (!student.active || student.registrationStatus === "pending")
      throw bad("Only active students can be moved between classes.");
    await moveStudentSlot(student, b.subject, b.slot);
    res.json({ ok: true });
  }),
);

router.get(
  "/database",
  wrap(async (req, res) => {
    const period = req.query.period || currentBillingPeriod();
    if (!isValidBillingPeriod(period)) throw bad("Choose a valid billing month.");
    res.json(await getFinanceData(period));
  }),
);

router.get(
  "/database/export.xlsx",
  wrap(async (req, res) => {
    const period = req.query.period || currentBillingPeriod();
    if (!isValidBillingPeriod(period)) throw bad("Choose a valid billing month.");
    const file = await createFinanceWorkbook(period);
    res
      .set({
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="examentor-finance-${period}.xlsx"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      })
      .send(Buffer.from(file));
  }),
);

router.patch(
  "/database/payments/:studentId",
  wrap(async (req, res) => {
    const b = parse(
      z.object({
        period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
        status: z.enum(["paid", "unpaid"]),
      }),
      req.body,
    );
    const student = await Student.findById(req.params.studentId);
    if (!student) throw notFound("Student not found.");
    if (b.period === currentBillingPeriod())
      await ensureStudentPayments(b.period);
    const payment = await StudentPayment.findOneAndUpdate(
      { studentId: String(student._id), period: b.period },
      {
        status: b.status,
        paidAt: b.status === "paid" ? new Date() : null,
        updatedBy: String(req.user._id),
      },
      { new: true },
    );
    if (!payment)
      throw bad("There is no payment record for that student and month.");
    res.json({ payment: payment.toJSON() });
  }),
);

router.post(
  "/users/:id/resend-invite",
  wrap(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) throw notFound("Account not found.");
    if (user.passwordHash) throw bad("This person has already set a password.");
    res.json(await invite(user));
  }),
);

// ---------- tutors ----------
router.post(
  "/tutors",
  wrap(async (req, res) => {
    const b = parse(
      z.object({
        name: z.string().trim().min(2, "Enter the tutor name."),
        email,
        subjects: z.array(z.string()).min(1, "Choose at least one subject."),
      }),
      req.body,
    );
    if (await User.exists({ email: b.email }))
      throw conflict("An account with this email already exists.");
    const tutor = await Tutor.create(b);
    const user = await User.create({
      role: "tutor",
      refId: String(tutor._id),
      name: tutor.name,
      email: tutor.email,
    });
    res.status(201).json({ tutor: tutor.toJSON(), invite: await invite(user) });
  }),
);

router.patch(
  "/tutors/:id",
  wrap(async (req, res) => {
    const b = parse(
      z.object({
        name: z.string().trim().min(2).optional(),
        subjects: z.array(z.string()).min(1).optional(),
        active: z.boolean().optional(),
      }),
      req.body,
    );
    const tutor = await Tutor.findByIdAndUpdate(req.params.id, b, {
      new: true,
    });
    if (!tutor) throw notFound("Tutor not found.");
    await User.updateOne(
      { role: "tutor", refId: String(tutor._id) },
      {
        ...(b.name ? { name: b.name } : {}),
        ...(b.active != null ? { active: b.active } : {}),
      },
    );
    res.json({ tutor: tutor.toJSON() });
  }),
);

// ---------- timetable ----------
router.post(
  "/classes",
  wrap(async (req, res) => {
    const b = parse(
      z.object({
        subject: z.string().min(1),
        slot: z.enum(["class1", "class2"]).default("class1"),
        tutorId: z.string().min(1),
        start: dateStr,
        durationMin: z.coerce.number().int().min(15).max(300).default(90),
        repeatWeeks: z.coerce.number().int().min(1).max(52).default(1),
        topic: z.string().trim().optional(),
      }),
      req.body,
    );
    if (!(await Tutor.exists({ _id: b.tutorId }))) throw bad("Choose a tutor.");
    const settings = await loadSettings();
    const subjectClass = await SubjectClass.findOneAndUpdate(
      { subject: b.subject, slot: b.slot },
      { $setOnInsert: { studentIds: [] } },
      { upsert: true, new: true },
    );
    if (subjectClass.studentIds.length > 10)
      throw conflict("This class already exceeds its 10-student limit. Update its roster first.");
    const docs = [];
    for (let i = 0; i < b.repeatWeeks; i++) {
      const start = new Date(b.start);
      start.setDate(start.getDate() + i * 7);
      docs.push({
        week: weekOf(start, settings.programmeStart),
        subject: b.subject,
        slot: b.slot,
        tutorId: b.tutorId,
        start,
        durationMin: b.durationMin,
        topic: b.topic || "To be set",
        studentIds: subjectClass.studentIds,
      });
    }
    if (docs.some((d) => d.week < 1))
      throw bad(
        "That date is before the programme start. Change the programme start in Settings first.",
      );
    const created = await Class.insertMany(docs);
    res.status(201).json({ classes: created.map((c) => c.toJSON()) });
  }),
);

router.patch(
  "/classes/:id",
  wrap(async (req, res) => {
    const b = parse(
      z.object({
        start: dateStr.optional(),
        tutorId: z.string().optional(),
        durationMin: z.coerce.number().int().min(15).max(300).optional(),
        topic: z.string().trim().optional(),
        applyFuture: z.boolean().optional(),
      }),
      req.body,
    );
    const c = await Class.findById(req.params.id);
    if (!c) throw notFound("Class not found.");
    const settings = await loadSettings();
    const oldStart = new Date(c.start);
    const slot = (x) =>
      `${x.subject}|${new Date(x.start).getDay()}|${new Date(x.start).getHours()}|${new Date(x.start).getMinutes()}`;
    const targets = b.applyFuture
      ? (
          await Class.find({ subject: c.subject, start: { $gte: oldStart } })
        ).filter((x) => slot(x) === slot(c))
      : [c];
    const midnight = (d) => new Date(d).setHours(0, 0, 0, 0);
    const dayShift = b.start
      ? Math.round((midnight(b.start) - midnight(oldStart)) / 864e5)
      : 0;
    for (const t of targets) {
      if (b.start) {
        const ns = new Date(t.start);
        ns.setDate(ns.getDate() + dayShift);
        ns.setHours(b.start.getHours(), b.start.getMinutes(), 0, 0);
        t.start = ns;
        t.week = weekOf(ns, settings.programmeStart);
        await Assignment.updateMany(
          { classId: String(t._id) },
          { week: t.week },
        );
      }
      if (b.tutorId) t.tutorId = b.tutorId;
      if (b.durationMin) t.durationMin = b.durationMin;
      await t.save();
    }
    if (b.topic != null) {
      c.topic = b.topic;
      await c.save();
    }
    res.json({ ok: true, updated: targets.length });
  }),
);

router.delete(
  "/classes/:id",
  wrap(async (req, res) => {
    const id = req.params.id;
    const assignments = await Assignment.find({ classId: id });
    await Submission.deleteMany({
      assignmentId: { $in: assignments.map((a) => String(a._id)) },
    });
    await Assignment.deleteMany({ classId: id });
    await Attendance.deleteOne({ classId: id });
    await Class.deleteOne({ _id: id });
    res.json({ ok: true });
  }),
);

// ---------- tests and mocks ----------
router.post(
  "/test-defs",
  wrap(async (req, res) => {
    const b = parse(
      z.object({
        week: z.coerce.number().int().min(1),
        subject: z.string().min(1),
        title: z.string().trim().min(2),
        deadline: dateStr,
      }),
      req.body,
    );
    res.status(201).json({ testDef: (await TestDef.create(b)).toJSON() });
  }),
);
router.patch(
  "/test-defs/:id",
  wrap(async (req, res) => {
    const b = parse(
      z.object({
        deadline: dateStr.optional(),
        title: z.string().trim().min(2).optional(),
      }),
      req.body,
    );
    const d = await TestDef.findByIdAndUpdate(req.params.id, b, { new: true });
    if (!d) throw notFound();
    res.json({ testDef: d.toJSON() });
  }),
);
router.delete(
  "/test-defs/:id",
  wrap(async (req, res) => {
    await TestDef.deleteOne({ _id: req.params.id });
    await TestResult.deleteMany({ defId: req.params.id });
    res.json({ ok: true });
  }),
);

// One test per subject per week (two for English). Deadlines fall in the following week.
router.post(
  "/test-defs/generate",
  wrap(async (req, res) => {
    const b = parse(
      z.object({
        fromWeek: z.coerce.number().int().min(1),
        toWeek: z.coerce.number().int().min(1).max(60),
        subjects: z.array(z.string()).optional(),
      }),
      req.body,
    );
    if (b.toWeek < b.fromWeek)
      throw bad("The last week must not be before the first week.");
    const settings = await loadSettings();
    const subjects = b.subjects?.length
      ? b.subjects
      : (await Student.distinct("subjects", { active: true })).filter((s) =>
          settings.subjects.includes(s),
        );
    const existing = new Set(
      (await TestDef.find({ week: { $gte: b.fromWeek, $lte: b.toWeek } })).map(
        (d) => `${d.week}|${d.title}`,
      ),
    );
    const docs = [];
    for (let w = b.fromWeek; w <= b.toWeek; w++) {
      for (const subject of subjects) {
        const n = subject === "English" ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const title = `Week ${w} ${subject} test${n > 1 ? ` ${i + 1}` : ""}`;
          if (existing.has(`${w}|${title}`)) continue;
          const dl = weekStart(w + 1, settings.programmeStart);
          dl.setDate(dl.getDate() + 1 + i);
          dl.setHours(23, 59, 0, 0);
          docs.push({ week: w, subject, title, deadline: dl });
        }
      }
    }
    if (docs.length) await TestDef.insertMany(docs);
    res.json({ created: docs.length });
  }),
);

router.post(
  "/mock-defs",
  wrap(async (req, res) => {
    const b = parse(
      z.object({
        week: z.coerce.number().int().min(1),
        title: z.string().trim().min(2),
        date: dateStr,
        deadline: dateStr,
      }),
      req.body,
    );
    res.status(201).json({ mockDef: (await MockDef.create(b)).toJSON() });
  }),
);
router.patch(
  "/mock-defs/:id",
  wrap(async (req, res) => {
    const b = parse(
      z.object({
        date: dateStr.optional(),
        deadline: dateStr.optional(),
        title: z.string().trim().min(2).optional(),
      }),
      req.body,
    );
    const d = await MockDef.findByIdAndUpdate(req.params.id, b, { new: true });
    if (!d) throw notFound();
    res.json({ mockDef: d.toJSON() });
  }),
);
router.post(
  "/mock-defs/generate",
  wrap(async (req, res) => {
    const b = parse(
      z.object({
        fromWeek: z.coerce.number().int().min(1),
        toWeek: z.coerce.number().int().min(1).max(60),
      }),
      req.body,
    );
    const settings = await loadSettings();
    const have = new Set((await MockDef.find()).map((m) => m.week));
    let n = await MockDef.countDocuments();
    const docs = [];
    for (let w = b.fromWeek; w <= b.toWeek; w++) {
      if (w % 2 !== 0 || have.has(w)) continue;
      const d = weekStart(w, settings.programmeStart);
      d.setDate(d.getDate() + 5);
      d.setHours(9, 0, 0, 0);
      const e = new Date(d);
      e.setDate(e.getDate() + 1);
      e.setHours(23, 59, 0, 0);
      docs.push({
        week: w,
        title: `Full JAMB mock ${++n}`,
        date: d,
        deadline: e,
      });
    }
    if (docs.length) await MockDef.insertMany(docs);
    res.json({ created: docs.length });
  }),
);

// ---------- settings ----------
router.patch(
  "/settings",
  wrap(async (req, res) => {
    const b = parse(
      z.object({
        weights: z
          .object({
            attendance: z.coerce.number().min(0).max(100),
            assignments: z.coerce.number().min(0).max(100),
            cbt: z.coerce.number().min(0).max(100),
          })
          .optional(),
        partValues: z
          .object({
            "1/3": z.coerce.number().min(0).max(100),
            "1/2": z.coerce.number().min(0).max(100),
            "2/3": z.coerce.number().min(0).max(100),
          })
          .optional(),
        assignmentDeadlineHours: z.coerce.number().min(1).max(240).optional(),
        subjects: z.array(z.string().trim().min(2)).min(1).optional(),
        subjectSchedules: z
          .array(
            z.object({
              subject: z.string().trim().min(2),
              class1: z.string().trim().default(""),
              class2: z.string().trim().default(""),
            }),
          )
          .optional(),
        programmeStart: dateStr.optional(),
      }),
      req.body,
    );
    if (
      b.weights &&
      b.weights.attendance + b.weights.assignments + b.weights.cbt !== 100
    )
      throw bad("The weights must add up to 100.");
    const s = await Settings.findOne({ key: "main" });
    if (b.weights) s.weights = b.weights;
    if (b.partValues) s.partValues = b.partValues;
    if (b.assignmentDeadlineHours)
      s.assignmentDeadlineHours = b.assignmentDeadlineHours;
    if (b.subjects) s.subjects = [...new Set(b.subjects)];
    if (b.subjectSchedules) {
      s.subjectSchedules = b.subjectSchedules;
      const slots = b.subjectSchedules.flatMap(({ subject }) =>
        ["class1", "class2"].map((slot) => ({
          updateOne: {
            filter: { subject, slot },
            update: { $setOnInsert: { studentIds: [] } },
            upsert: true,
          },
        })),
      );
      if (slots.length)
        await SubjectClass.bulkWrite(slots, { ordered: false });
    }
    if (b.programmeStart) {
      s.programmeStart = startOfWeek(b.programmeStart);
      for (const c of await Class.find()) {
        const w = weekOf(c.start, s.programmeStart);
        if (w !== c.week) {
          c.week = w;
          await c.save();
          await Assignment.updateMany({ classId: String(c._id) }, { week: w });
        }
      }
    }
    await s.save();
    res.json({ settings: s.toJSON() });
  }),
);

// ---------- results review ----------
router.patch(
  "/tests/:id",
  wrap(async (req, res) => {
    const b = parse(
      z.object({
        questions: z.coerce.number().int().min(1).max(400),
        score: z.coerce.number().int().min(0),
        mockScores: z
          .record(z.coerce.number().int().min(0).max(100))
          .optional(),
      }),
      req.body,
    );
    const t = await TestResult.findById(req.params.id);
    if (!t) throw notFound("Result not found.");
    if (b.score > b.questions)
      throw bad("The score cannot be more than the number of questions.");
    t.questions = b.questions;
    t.score = b.score;
    if (t.type === "mock" && b.mockScores) {
      const overall = Object.values(b.mockScores).reduce((a, v) => a + v, 0);
      t.mock = { scores: b.mockScores, overall };
      t.markModified("mock");
    }
    t.status = "corrected";
    t.readBy = "admin";
    await t.save();
    await Alert.updateMany({ testId: String(t._id) }, { resolved: true });
    res.json({ test: t.toJSON() });
  }),
);
router.post(
  "/alerts/:id/resolve",
  wrap(async (req, res) => {
    await Alert.updateOne({ _id: req.params.id }, { resolved: true });
    res.json({ ok: true });
  }),
);

// ---------- reports and jobs ----------
router.post(
  "/reports/send",
  wrap(async (req, res) => {
    const b = parse(
      z.object({
        kind: z.enum(["weekly", "monthly"]),
        studentId: z.string(),
        ref: z.coerce.number().int().min(1),
      }),
      req.body,
    );
    const db = await buildDataset({ role: "admin" });
    if (!db.students.some((s) => s.id === b.studentId))
      throw notFound("Student not found.");
    const r = await sendReport(db, b.kind, b.studentId, b.ref);
    res.json({ status: r.status, error: r.error });
  }),
);
router.post(
  "/jobs/run",
  wrap(async (_req, res) => res.json(await runJobs())),
);
