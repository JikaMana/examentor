import test from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { buildFinanceWorkbook } from "../src/services/finance.js";

test("finance workbook includes all six sheets and preserves account numbers", async () => {
  const buffer = await buildFinanceWorkbook({
    period: "2025-03",
    students: [
      {
        id: "student-1",
        name: "Student One",
        email: "student@example.test",
        phone: "",
        parentName: "Parent One",
        parentEmail: "parent@example.test",
        parentPhone: "",
        plan: "Custom",
        subjects: "English",
        subjectCount: 1,
        monthlyFee: 3500,
        feeStatus: "paid",
        activation: "₦4,000 due",
        registeredAt: null,
        status: "Active",
      },
    ],
    tutors: [
      {
        id: "tutor-1",
        name: "Tutor One",
        email: "tutor@example.test",
        phone: "",
        bankName: "Example Bank",
        accountNumber: "0000123456",
        accountName: "Tutor One",
        subjects: "English",
        classTimes: "Monday",
        studentsInClass: 1,
        monthlyPay: 2100,
        registeredAt: null,
        status: "Active",
      },
    ],
    studentFees: [
      { studentId: "student-1", subject: "English", class: "Class 1", feeCharged: 3500 },
    ],
    tutorPayRows: [
      { tutor: "Tutor One", subject: "English", paidStudents: 1, standardFee: 3500, idealRevenue: 3500, tutorShare: 2100 },
    ],
    classes: [
      { subject: "English", class1: "Monday", class2: "Tuesday", tutor: "Tutor One", enrolled: "Class 1: 1/10; Class 2: 0/10" },
    ],
    summary: {
      totalFeesExpected: 3500,
      totalFeesReceived: 3500,
      totalTutorPay: 2100,
      balanceForBurhanTutors: 1400,
    },
  });
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Buffer.from(buffer));

  assert.deepEqual(workbook.worksheets.map((sheet) => sheet.name), [
    "Students",
    "Tutors",
    "Student Fees",
    "Tutor Pay",
    "Classes",
    "Summary",
  ]);
  assert.equal(workbook.getWorksheet("Tutors").getCell("F2").value, "0000123456");
  assert.equal(workbook.getWorksheet("Summary").getCell("E2").value, 1400);
});
