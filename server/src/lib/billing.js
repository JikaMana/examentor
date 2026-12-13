export const BILLING_PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/;
export const BILLING_TIME_ZONE = "Africa/Lagos";

export function billingDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: BILLING_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  return Object.fromEntries(
    parts
      .filter(({ type }) => type !== "literal")
      .map(({ type, value }) => [type, value]),
  );
}

export const currentBillingPeriod = (date = new Date()) => {
  const { year, month } = billingDateParts(date);
  return `${year}-${month}`;
};

export function effectiveSubjects(student) {
  const isFullJamb =
    /^full jamb/i.test(student.plan || "") &&
    (student.subjects || []).length === 4 &&
    (student.subjects || []).includes("English");
  return [...new Set(student.subjects || [])].map((subject) =>
    isFullJamb && subject === "Mathematics" ? "Further Mathematics" : subject,
  );
}

export function subjectFee(subject, subjectCount) {
  if (subject === "English" || subject === "English Language") return 3500;
  return subjectCount >= 4 ? 5500 : 6000;
}

export function monthlyStudentFee(student) {
  const subjects = [...new Set(student.subjects || [])];
  const isFullJamb =
    /^full jamb/i.test(student.plan || "") &&
    subjects.length === 4 &&
    subjects.includes("English");
  if (isFullJamb) return 20000;
  return subjects.reduce((total, subject) => total + subjectFee(subject, subjects.length), 0);
}

export function studentFeeRows(student, parent, payment, registeredClasses = []) {
  const subjects = effectiveSubjects(student);
  return subjects.map((subject) => ({
    studentId: String(student._id),
    subject,
    class: registeredClasses.find((item) => item.subject === subject)?.slot || "",
    feeCharged: subjectFee(subject, subjects.length),
    feeStatus: payment?.status || "unpaid",
    parent,
  }));
}

export const standardTutorFee = (subject) =>
  subject === "English" || subject === "English Language" ? 3500 : 6000;
