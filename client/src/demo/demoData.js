import { startOfWeek, weekLabel, weekOf } from "../lib/dates";

const parentId = "demo-parent";
const studentIds = ["demo-student-amina", "demo-student-yusuf"];
const subjects = ["English", "Mathematics", "Physics", "Chemistry"];
const plan = "SS3 · 3-month JAMB & WAEC preparation";
const topics = {
  English: [
    "Comprehension and inference",
    "Lexis and structure",
    "Oral English",
  ],
  Mathematics: [
    "Quadratic equations",
    "Sequences and series",
    "Coordinate geometry",
  ],
  Physics: ["Waves and sound", "Motion and forces", "Electric circuits"],
  Chemistry: ["Chemical bonding", "Acids and bases", "Organic chemistry"],
};

function atWeek(programmeStart, week, day, hour = 10) {
  const date = startOfWeek(new Date(programmeStart));
  date.setDate(date.getDate() + (week - 1) * 7 + day);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
}

function createDataset(now) {
  const programmeStart = startOfWeek(new Date(now));
  programmeStart.setDate(programmeStart.getDate() - 35);
  programmeStart.setHours(12, 0, 0, 0);
  const programmeStartIso = programmeStart.toISOString();
  const currentWeek = weekOf(now, programmeStartIso);
  const students = [
    {
      id: studentIds[0],
      name: "Amina Muhammad",
      email: "amina.sample@example.test",
      parentId,
      subjects: [...subjects],
      plan,
      registrationStatus: "approved",
      active: true,
    },
    {
      id: studentIds[1],
      name: "Yusuf Muhammad",
      email: "yusuf.sample@example.test",
      parentId,
      subjects: ["English", "Mathematics", "Physics"],
      plan,
      registrationStatus: "approved",
      active: true,
    },
  ];
  const classes = [];
  const attendance = {};
  const assignments = [];
  const submissions = [];
  const testDefs = [];
  const tests = [];
  const mockDefs = [];
  const emails = [];

  for (let week = 1; week <= currentWeek; week += 1) {
    subjects.forEach((subject, index) => {
      const classId = `demo-class-w${week}-${index + 1}`;
      const start = atWeek(
        programmeStartIso,
        week,
        index + 1,
        index % 2 ? 14 : 10,
      );
      const cls = {
        id: classId,
        week,
        subject,
        tutorId: `demo-tutor-${index + 1}`,
        start,
        durationMin: 90,
        topic: topics[subject][(week + index) % topics[subject].length],
        studentIds,
      };
      classes.push(cls);
      if (new Date(start).getTime() + 90 * 60 * 1000 < now.getTime()) {
        attendance[classId] = {
          markedBy: cls.tutorId,
          markedAt: new Date(
            new Date(start).getTime() + 90 * 60 * 1000,
          ).toISOString(),
          marks: Object.fromEntries(
            studentIds.map((id, childIndex) => [
              id,
              week % 5 === 0 && index === 3 && childIndex === 1
                ? { status: "part", part: "2/3" }
                : { status: "full" },
            ]),
          ),
        };
      }

      const assignmentId = `demo-assignment-w${week}-${index + 1}`;
      assignments.push({
        id: assignmentId,
        classId,
        week,
        subject,
        title: `${subject}: ${topics[subject][(week + index) % topics[subject].length]}`,
        total: 20,
        deadline: atWeek(programmeStartIso, week, 5, 23),
      });
      studentIds.forEach((studentId, childIndex) => {
        const score = Math.max(12, 18 - ((week + index + childIndex) % 5));
        submissions.push({
          id: `demo-submission-w${week}-${index + 1}-${childIndex + 1}`,
          assignmentId,
          studentId,
          photos: [],
          submittedAt: atWeek(programmeStartIso, week, 4, 17),
          late: week % 6 === 0 && index === 2,
          score,
          total: 20,
        });
      });

      const testId = `demo-testdef-w${week}-${index + 1}`;
      testDefs.push({
        id: testId,
        week,
        subject,
        title: `${weekLabel(week, currentWeek)} ${subject} CBT`,
        deadline: atWeek(programmeStartIso, week, 6, 20),
      });
      studentIds.forEach((studentId, childIndex) => {
        if (week < currentWeek || index < 2) {
          tests.push({
            id: `demo-test-w${week}-${index + 1}-${childIndex + 1}`,
            defId: testId,
            studentId,
            type: "weekly",
            subject,
            week,
            questions: 20,
            score: 13 + ((week + index + childIndex) % 8),
            status: "corrected",
          });
        }
      });
    });

    if (week === 2 || week === 4 || week === currentWeek) {
      const mockId = `demo-mockdef-w${week}`;
      mockDefs.push({
        id: mockId,
        week,
        title: `JAMB Full Mock · ${weekLabel(week, currentWeek)}`,
        date: atWeek(programmeStartIso, week, 5, 9),
        deadline: atWeek(programmeStartIso, week, 6, 20),
      });
      if (week < currentWeek) {
        studentIds.forEach((studentId, childIndex) => {
          const scores = {
            English: 54 + childIndex * 5 + week,
            Mathematics: 48 + childIndex * 6 + week,
            Physics: 52 + childIndex * 4 + week,
            Chemistry: 50 + childIndex * 5 + week,
          };
          tests.push({
            id: `demo-mock-w${week}-${childIndex + 1}`,
            defId: mockId,
            studentId,
            type: "mock",
            week,
            status: "corrected",
            mock: {
              overall: Object.values(scores).reduce(
                (sum, score) => sum + score,
                0,
              ),
              scores,
            },
          });
        });
      }
    }

    if (week < currentWeek) {
      students.forEach((student) => {
        emails.push({
          id: `demo-email-weekly-${student.id}-${week}`,
          kind: "weekly",
          studentId: student.id,
          ref: week,
          to: "parent.sample@example.test",
          subject: `Week ${week} learning report`,
          at: atWeek(programmeStartIso, week, 6, 21),
          status: "sent",
        });
      });
    }
  }

  emails.push({
    id: "demo-email-monthly-amina-1",
    kind: "monthly",
    studentId: studentIds[0],
    ref: 1,
    to: "parent.sample@example.test",
    subject: "Month 1 improvement report",
    at: atWeek(programmeStartIso, 4, 6, 21),
    status: "sent",
  });

  return {
    settings: {
      id: "demo-settings",
      programmeStart: programmeStartIso,
      weights: { attendance: 30, assignments: 30, cbt: 40 },
      partValues: { "1/3": 30, "1/2": 50, "2/3": 75 },
      assignmentDeadlineHours: 24,
      subjects: [...subjects],
    },
    students,
    parents: [
      {
        id: parentId,
        name: "Jordan Muhammad",
        email: "parent.sample@example.test",
        phone: "+234 800 555 0142",
      },
    ],
    tutors: subjects.map((subject, index) => ({
      id: `demo-tutor-${index + 1}`,
      name: ["Grace Adeyemi", "Daniel Bello", "Mariam Hassan", "Chidi Nwosu"][
        index
      ],
      subjects: [subject],
    })),
    classes,
    attendance,
    assignments,
    submissions,
    testDefs,
    mockDefs,
    tests,
    alerts: [],
    emails,
  };
}

export function createInitialDemoState(now = new Date()) {
  return {
    version: 1,
    db: createDataset(now),
    selectedChildId: studentIds[0],
    tourCompleted: false,
  };
}

export function isValidDemoState(value) {
  const db = value?.db;
  const isRecord = (item) =>
    item !== null && typeof item === "object" && !Array.isArray(item);
  const isDate = (item) =>
    typeof item === "string" && Number.isFinite(Date.parse(item));
  return (
    value?.version === 1 &&
    typeof value.tourCompleted === "boolean" &&
    studentIds.includes(value.selectedChildId) &&
    Array.isArray(db?.students) &&
    db.students.length === studentIds.length &&
    db.students.every(
      (student) =>
        isRecord(student) &&
        studentIds.includes(student.id) &&
        student.parentId === parentId &&
        typeof student.name === "string" &&
        student.plan === plan &&
        Array.isArray(student.subjects) &&
        student.subjects.every((subject) => typeof subject === "string"),
    ) &&
    Array.isArray(db?.classes) &&
    db.classes.every(
      (item) =>
        isRecord(item) &&
        item.id?.startsWith("demo-class-") &&
        Number.isInteger(item.week) &&
        typeof item.subject === "string" &&
        isDate(item.start) &&
        Array.isArray(item.studentIds) &&
        item.studentIds.every((id) => studentIds.includes(id)),
    ) &&
    Array.isArray(db?.assignments) &&
    db.assignments.every(
      (item) =>
        isRecord(item) &&
        item.id?.startsWith("demo-assignment-") &&
        item.classId?.startsWith("demo-class-") &&
        Number.isInteger(item.week) &&
        typeof item.subject === "string" &&
        isDate(item.deadline),
    ) &&
    Array.isArray(db?.submissions) &&
    db.submissions.every(
      (item) =>
        isRecord(item) &&
        item.id?.startsWith("demo-submission-") &&
        item.assignmentId?.startsWith("demo-assignment-") &&
        studentIds.includes(item.studentId),
    ) &&
    Array.isArray(db?.testDefs) &&
    db.testDefs.every(
      (item) =>
        isRecord(item) &&
        item.id?.startsWith("demo-testdef-") &&
        typeof item.subject === "string" &&
        isDate(item.deadline),
    ) &&
    Array.isArray(db?.mockDefs) &&
    db.mockDefs.every(
      (item) =>
        isRecord(item) &&
        item.id?.startsWith("demo-mockdef-") &&
        isDate(item.date) &&
        isDate(item.deadline),
    ) &&
    Array.isArray(db?.tests) &&
    db.tests.every(
      (item) =>
        isRecord(item) &&
        (item.id?.startsWith("demo-test-") ||
          item.id?.startsWith("demo-mock-")) &&
        studentIds.includes(item.studentId) &&
        (item.type !== "mock" ||
          (isRecord(item.mock) && isRecord(item.mock.scores))),
    ) &&
    Array.isArray(db?.emails) &&
    db.emails.every(
      (item) =>
        isRecord(item) &&
        item.id?.startsWith("demo-email-") &&
        studentIds.includes(item.studentId) &&
        isDate(item.at),
    ) &&
    Array.isArray(db?.alerts) &&
    Array.isArray(db?.tutors) &&
    db.settings?.id === "demo-settings" &&
    isDate(db.settings.programmeStart) &&
    isRecord(db.settings.weights) &&
    ["attendance", "assignments", "cbt"].every((key) =>
      Number.isFinite(db.settings.weights[key]),
    ) &&
    isRecord(db.settings.partValues) &&
    isRecord(db.attendance) &&
    Object.values(db.attendance).every(
      (item) => isRecord(item) && isRecord(item.marks),
    )
  );
}
