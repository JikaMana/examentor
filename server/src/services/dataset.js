// Builds the data the React app needs, limited to what the signed-in person may see.
// The shape matches what src/lib/scoring.js expects, so the same scoring code runs on both sides.
import {
  Alert,
  Assignment,
  Attendance,
  Class,
  EmailLog,
  MockDef,
  Parent,
  Settings,
  Student,
  Submission,
  SubjectClass,
  TestDef,
  TestResult,
  Tutor,
  User,
} from "../models.js";
import { currentBillingPeriod } from "../lib/billing.js";
import { getTutorPayRows } from "./finance.js";

const json = (docs) => docs.map((d) => d.toJSON());

export async function loadSettings() {
  const s = await Settings.findOne({ key: "main" });
  return s.toJSON();
}

export async function buildDataset(user) {
  const settings = await loadSettings();
  const role = user.role;
  let students, classes;

  if (role === "admin") {
    students = await Student.find();
    classes = await Class.find();
  } else if (role === "tutor") {
    classes = await Class.find({ tutorId: user.refId });
    const ids = [...new Set(classes.flatMap((c) => c.studentIds))];
    students = await Student.find({ _id: { $in: ids } });
  } else if (role === "student") {
    students = await Student.find({ _id: user.refId });
    classes = await Class.find({ studentIds: user.refId });
  } else {
    students = await Student.find({ parentId: user.refId });
    const ids = students.map((s) => String(s._id));
    classes = await Class.find({ studentIds: { $in: ids } });
  }

  const studentIds = students.map((s) => String(s._id));
  const sidSet = new Set(studentIds);
  const classIds = classes.map((c) => String(c._id));
  const restrictToOwn = role === "student" || role === "parent";

  const classJson = json(classes).map((c) =>
    restrictToOwn
      ? { ...c, studentIds: c.studentIds.filter((s) => sidSet.has(s)) }
      : c,
  );

  const attendanceDocs = await Attendance.find({ classId: { $in: classIds } });
  const attendance = {};
  for (const a of attendanceDocs) {
    let marks = a.marks || {};
    if (restrictToOwn)
      marks = Object.fromEntries(
        Object.entries(marks).filter(([sid]) => sidSet.has(sid)),
      );
    attendance[a.classId] = {
      markedBy: a.markedBy,
      markedAt: a.markedAt,
      marks,
    };
  }

  const assignments = await Assignment.find({ classId: { $in: classIds } });
  const assignmentIds = assignments.map((a) => String(a._id));
  const submissions = await Submission.find({
    assignmentId: { $in: assignmentIds },
    studentId: { $in: studentIds },
  });
  const testDefs = await TestDef.find();
  const mockDefs = await MockDef.find();
  const tests = await TestResult.find({ studentId: { $in: studentIds } });

  const parents =
    role === "admin"
      ? await Parent.find()
      : role === "parent"
        ? await Parent.find({ _id: user.refId })
        : [];
  const tutors =
    role === "admin"
      ? await Tutor.find()
      : await Tutor.find({
          _id: { $in: [...new Set(classes.map((c) => c.tutorId))] },
        });
  const tutorsOut = json(tutors).map((t) =>
    role === "admin" ||
    (role === "tutor" && t.id === user.refId)
      ? t
      : { id: t.id, name: t.name, subjects: t.subjects },
  );

  let users = [],
    alerts = [],
    emails = [],
    subjectClasses = [],
    tutorPay = [];
  if (role === "admin") {
    subjectClasses = json(await SubjectClass.find());
    const u = await User.find().select(
      "role refId name email inviteTokenHash active approved",
    );
    users = u.map((x) => ({
      id: String(x._id),
      role: x.role,
      refId: x.refId,
      name: x.name,
      email: x.email,
      invited: !!x.inviteTokenHash,
      active: x.active,
      approved: x.approved,
    }));
    alerts = json(await Alert.find().sort({ at: -1 }).limit(200));
    emails = json(await EmailLog.find().sort({ at: -1 }).limit(500));
  } else if (role === "parent") {
    emails = json(
      await EmailLog.find({
        studentId: { $in: studentIds },
        kind: { $in: ["weekly", "monthly"] },
        status: { $ne: "failed" },
      }),
    );
  }
  if (role === "tutor") {
    tutorPay = await getTutorPayRows(user.refId, currentBillingPeriod());
  }

  return {
    settings,
    users,
    students: json(students),
    parents: json(parents),
    tutors: tutorsOut,
    subjectClasses,
    tutorPay,
    classes: classJson,
    attendance,
    assignments: json(assignments),
    submissions: json(submissions),
    testDefs: json(testDefs),
    mockDefs: json(mockDefs),
    tests: json(tests),
    alerts,
    emails,
  };
}
