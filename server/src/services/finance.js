import ExcelJS from "exceljs";
import {
  Class,
  Parent,
  Settings,
  Student,
  StudentPayment,
  SubjectClass,
  Tutor,
} from "../models.js";
import {
  BILLING_PERIOD,
  currentBillingPeriod,
  effectiveSubjects,
  monthlyStudentFee,
  standardTutorFee,
  studentFeeRows,
} from "../lib/billing.js";
import { bad } from "../errors.js";

export async function ensureStudentPayments(period = currentBillingPeriod()) {
  if (!BILLING_PERIOD.test(period)) throw bad("Choose a valid billing month.");
  const students = await Student.find().select(
    "_id subjects plan active registrationStatus name email phone parentId createdAt",
  );
  const existing = new Map(
    (await StudentPayment.find({ period }).select("studentId amount")).map(
      (payment) => [payment.studentId, payment.amount],
    ),
  );
  const changed = students.filter(
    (student) =>
      existing.get(String(student._id)) !== monthlyStudentFee(student),
  );
  if (changed.length) {
    await StudentPayment.bulkWrite(
      changed.map((student) => ({
        updateOne: {
          filter: { studentId: String(student._id), period },
          update: {
            $set: { amount: monthlyStudentFee(student) },
            $setOnInsert: { status: "unpaid" },
          },
          upsert: true,
        },
      })),
      { ordered: false },
    );
  }
  return students;
}

export async function getTutorPayRows(
  tutorId,
  period = currentBillingPeriod(),
) {
  const tutor = await Tutor.findById(tutorId).select("subjects name");
  if (!tutor) return [];
  const classes = await Class.find({ tutorId }).select("subject slot");
  const classSlots = new Set(
    classes.map((cls) => `${cls.subject}|${cls.slot}`),
  );
  const slots = await SubjectClass.find({
    subject: { $in: [...new Set([...(tutor.subjects || []), ...classes.map((cls) => cls.subject)])] },
  });
  const studentsInSlots = new Set(
    slots
      .filter((slot) => classSlots.has(`${slot.subject}|${slot.slot}`))
      .flatMap((slot) => slot.studentIds),
  );
  const [students, payments] = await Promise.all([
    Student.find({
      _id: { $in: [...studentsInSlots] },
      active: true,
      registrationStatus: { $ne: "pending" },
    }).select("_id"),
    StudentPayment.find({
      studentId: { $in: [...studentsInSlots] },
      period,
      status: "paid",
    }).select("studentId"),
  ]);
  const eligible = new Set(students.map((student) => String(student._id)));
  const paid = new Set(
    payments
      .map((payment) => payment.studentId)
      .filter((studentId) => eligible.has(studentId)),
  );
  const subjects = [...new Set([...(tutor.subjects || []), ...classes.map((cls) => cls.subject)])];
  return subjects.map((subject) => {
    const assigned = new Set(
      slots
        .filter(
          (slot) =>
            slot.subject === subject &&
            classSlots.has(`${slot.subject}|${slot.slot}`),
        )
        .flatMap((slot) => slot.studentIds),
    );
    const paidStudents = [...assigned].filter((studentId) =>
      paid.has(studentId),
    ).length;
    const standardFee = standardTutorFee(subject);
    const idealRevenue = paidStudents * standardFee;
    return {
      tutorId: String(tutor._id),
      tutor: tutor.name,
      subject,
      paidStudents,
      standardFee,
      idealRevenue,
      tutorShare: Math.round(idealRevenue * 0.6),
    };
  });
}

export async function getFinanceData(period = currentBillingPeriod()) {
  if (!BILLING_PERIOD.test(period)) throw bad("Choose a valid billing month.");
  const settings = await Settings.findOne({ key: "main" });
  if (settings.billingStart && period < settings.billingStart)
    throw bad(`Payment records are available from ${settings.billingStart}.`);
  const students =
    period === currentBillingPeriod()
      ? await ensureStudentPayments(period)
      : await Student.find().select(
          "_id subjects plan active registrationStatus name email phone parentId createdAt",
        );
  const [parents, tutors, payments, classes, subjectClasses] = await Promise.all([
    Parent.find(),
    Tutor.find(),
    StudentPayment.find({ period }),
    Class.find(),
    SubjectClass.find(),
  ]);

  const parentById = new Map(parents.map((parent) => [String(parent._id), parent]));
  const paymentByStudent = new Map(
    payments.map((payment) => [payment.studentId, payment]),
  );
  const studentById = new Map(students.map((student) => [String(student._id), student]));
  const slotByKey = new Map(
    subjectClasses.map((item) => [`${item.subject}|${item.slot}`, item]),
  );

  const studentRows = students.map((student) => {
    const id = String(student._id);
    const parent = parentById.get(student.parentId);
    const payment = paymentByStudent.get(id);
    const subjects = effectiveSubjects(student);
    const eligible =
      student.active && student.registrationStatus !== "pending";
    return {
      id,
      name: student.name,
      email: student.email,
      phone: student.phone || "",
      parentName: parent?.name || "",
      parentEmail: parent?.email || "",
      parentPhone: parent?.phone || "",
      plan: student.plan || "Custom",
      subjects: subjects.join(", "),
      subjectCount: subjects.length,
      monthlyFee: monthlyStudentFee(student),
      feeStatus: payment?.status || "unpaid",
      activation:
        /^full jamb/i.test(student.plan || "") &&
        student.subjects.length === 4 &&
        student.subjects.includes("English")
          ? "Covered"
          : "₦4,000 due",
      registeredAt: student.createdAt || null,
      status:
        student.registrationStatus === "pending"
          ? "Pending"
          : student.active
            ? "Active"
            : "Inactive",
      eligible,
      paymentId: payment ? String(payment._id) : null,
      slotAssignments: subjects.map((subject) => {
        const selected = subjectClasses.find((item) =>
          item.studentIds.includes(id) && item.subject === subject,
        );
        return {
          subject,
          slot: selected?.slot || null,
          className: selected ? (selected.slot === "class1" ? "Class 1" : "Class 2") : "",
        };
      }),
    };
  });

  const tutorRows = tutors.map((tutor) => {
    const id = String(tutor._id);
    const classesByTutor = classes.filter((cls) => cls.tutorId === id);
    const subjects = [...new Set([...(tutor.subjects || []), ...classesByTutor.map((c) => c.subject)])];
    const payRows = subjects.map((subject) => {
      const slots = subjectClasses.filter((item) => item.subject === subject);
      const paidIds = new Set(
        slots.flatMap((slot) =>
          slot.studentIds.filter((studentId) => {
            const student = studentById.get(studentId);
            return (
              student?.active &&
              student.registrationStatus !== "pending" &&
              paymentByStudent.get(studentId)?.status === "paid" &&
              classesByTutor.some(
                (cls) => cls.subject === subject && cls.slot === slot.slot,
              )
            );
          }),
        ),
      );
      const standardFee = standardTutorFee(subject);
      const idealRevenue = paidIds.size * standardFee;
      return {
        tutorId: id,
        tutor: tutor.name,
        subject,
        paidStudents: paidIds.size,
        standardFee,
        idealRevenue,
        tutorShare: Math.round(idealRevenue * 0.6),
      };
    });
    return {
      id,
      name: tutor.name,
      email: tutor.email,
      phone: tutor.phone || "",
      bankName: tutor.bankName || "",
      accountNumber: tutor.accountNumber || "",
      accountName: tutor.accountName || "",
      subjects: subjects.join(", "),
      classTimes: (settings?.subjectSchedules || [])
        .filter((schedule) => subjects.includes(schedule.subject))
        .flatMap((schedule) => [schedule.class1, schedule.class2].filter(Boolean))
        .join("; "),
      studentsInClass: new Set(
        classesByTutor.flatMap((cls) => cls.studentIds),
      ).size,
      monthlyPay: payRows.reduce((total, row) => total + row.tutorShare, 0),
      registeredAt: tutor.createdAt || null,
      status: tutor.active ? "Active" : "Inactive",
      payRows,
    };
  });

  const studentFeeRowsOut = students.flatMap((student) => {
    const id = String(student._id);
    const parent = parentById.get(student.parentId);
    const rows = studentFeeRows(
      student,
      parent,
      paymentByStudent.get(id),
      subjectClasses
        .filter((item) => item.studentIds.includes(id))
        .map((item) => ({
          subject: item.subject,
          slot: item.slot === "class1" ? "Class 1" : "Class 2",
        })),
    );
    return rows.map(({ studentId, subject, class: className, feeCharged }) => ({
      studentId,
      subject,
      class: className,
      feeCharged,
    }));
  });

  const classRows = (settings?.subjectSchedules || []).map((schedule) => {
    const tutorNames = (slot) => {
      const ids = [
        ...new Set(
          classes
            .filter(
              (cls) =>
                cls.subject === schedule.subject &&
                cls.slot === slot &&
                cls.tutorId,
            )
            .map((cls) => cls.tutorId),
        ),
      ];
      return ids
        .map((id) => tutors.find((tutor) => String(tutor._id) === id)?.name)
        .filter(Boolean);
    };
    const class1 = slotByKey.get(`${schedule.subject}|class1`);
    const class2 = slotByKey.get(`${schedule.subject}|class2`);
    const enrolledCount = (slot) =>
      new Set(
        (slot?.studentIds || []).filter((id) => {
          const student = studentById.get(id);
          return student?.active && student.registrationStatus !== "pending";
        }),
      ).size;
    const class1Count = enrolledCount(class1);
    const class2Count = enrolledCount(class2);
    return {
      subject: schedule.subject,
      class1: schedule.class1,
      class2: schedule.class2,
      tutor: [...new Set([...tutorNames("class1"), ...tutorNames("class2")])].join(", "),
      enrolled: `Class 1: ${class1Count}/10${class1Count === 10 ? " (Full)" : ""}; Class 2: ${class2Count}/10${class2Count === 10 ? " (Full)" : ""}`,
    };
  });

  const expected = studentRows
    .filter((student) => student.eligible)
    .reduce((sum, student) => sum + student.monthlyFee, 0);
  const received = studentRows
    .filter(
      (student) =>
        student.eligible && paymentByStudent.get(student.id)?.status === "paid",
    )
    .reduce((sum, student) => sum + student.monthlyFee, 0);
  const tutorPay = tutorRows.reduce((sum, tutor) => sum + tutor.monthlyPay, 0);
  const summary = {
    period,
    totalFeesExpected: expected,
    totalFeesReceived: received,
    totalTutorPay: tutorPay,
    balanceForBurhanTutors: received - tutorPay,
  };

  return { period, students: studentRows, tutors: tutorRows, studentFees: studentFeeRowsOut, tutorPayRows: tutorRows.flatMap((t) => t.payRows), classes: classRows, summary };
}

const dateCell = (value) => (value ? new Date(value) : "");

export async function createFinanceWorkbook(period) {
  return buildFinanceWorkbook(await getFinanceData(period));
}

export async function buildFinanceWorkbook(data) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "ExaMentor";
  workbook.created = new Date();

  const addSheet = (name, columns, rows) => {
    const sheet = workbook.addWorksheet(name);
    sheet.columns = columns.map((header) => ({ header, width: Math.min(32, Math.max(14, header.length + 2)) }));
    sheet.addRows(rows);
    sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF203B5D" } };
    sheet.views = [{ state: "frozen", ySplit: 1 }];
    return sheet;
  };

  addSheet(
    "Students",
    ["Student ID", "Name", "Email", "Phone", "Parent name", "Parent report email", "Parent phone", "Plan", "Subjects", "Number of subjects", "Monthly fee (₦)", "Fee status", "CBT activation", "Date registered", "Status"],
    data.students.map((s) => [s.id, s.name, s.email, s.phone, s.parentName, s.parentEmail, s.parentPhone, s.plan, s.subjects, s.subjectCount, s.monthlyFee, s.feeStatus === "paid" ? "Paid" : "Unpaid", s.activation, dateCell(s.registeredAt), s.status]),
  );
  const tutorSheet = addSheet(
    "Tutors",
    ["Tutor ID", "Name", "Email", "Phone", "Bank name", "Account number", "Account name", "Subject", "Class times", "Students in class", "Monthly pay (₦)", "Date registered", "Status"],
    data.tutors.map((t) => [t.id, t.name, t.email, t.phone, t.bankName, t.accountNumber, t.accountName, t.subjects, t.classTimes, t.studentsInClass, t.monthlyPay, dateCell(t.registeredAt), t.status]),
  );
  tutorSheet.getColumn(6).numFmt = "@";
  addSheet(
    "Student Fees",
    ["Student ID", "Subject", "Class", "Fee charged (₦)"],
    data.studentFees.map((s) => [s.studentId, s.subject, s.class, s.feeCharged]),
  );
  addSheet(
    "Tutor Pay",
    ["Tutor", "Subject", "Paid students", "Standard fee", "Ideal revenue", "Tutor share (60%)"],
    data.tutorPayRows.map((t) => [t.tutor, t.subject, t.paidStudents, t.standardFee, t.idealRevenue, t.tutorShare]),
  );
  addSheet(
    "Classes",
    ["Subject", "Class 1", "Class 2", "Tutor", "Students enrolled out of 10"],
    data.classes.map((c) => [c.subject, c.class1, c.class2, c.tutor, c.enrolled]),
  );
  addSheet(
    "Summary",
    ["Billing month", "Total fees expected (₦)", "Total fees received (₦)", "Total tutor pay (₦)", "Balance for Burhan Tutors (₦)"],
    [[data.period, data.summary.totalFeesExpected, data.summary.totalFeesReceived, data.summary.totalTutorPay, data.summary.balanceForBurhanTutors]],
  );
  return workbook.xlsx.writeBuffer();
}

export const isValidBillingPeriod = (period) => BILLING_PERIOD.test(period || "");
