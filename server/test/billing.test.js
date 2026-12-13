import test from "node:test";
import assert from "node:assert/strict";
import {
  billingDateParts,
  currentBillingPeriod,
  effectiveSubjects,
  monthlyStudentFee,
  standardTutorFee,
} from "../src/lib/billing.js";

test("billing period follows the Nigeria calendar across UTC month boundaries", () => {
  const shortlyAfterNigeriaMidnight = new Date("2025-03-31T23:30:00.000Z");
  assert.equal(currentBillingPeriod(shortlyAfterNigeriaMidnight), "2025-04");
  assert.deepEqual(billingDateParts(shortlyAfterNigeriaMidnight), {
    year: "2025",
    month: "04",
    day: "01",
  });
});

test("Full JAMB requires the four-subject package price", () => {
  assert.equal(
    monthlyStudentFee({
      plan: "Full JAMB Package",
      subjects: ["English", "Mathematics", "Physics", "Chemistry"],
    }),
    20000,
  );
});

test("Custom fees discount each non-English subject from four subjects onward", () => {
  assert.equal(
    monthlyStudentFee({
      plan: "Custom",
      subjects: ["English", "Mathematics", "Physics"],
    }),
    15500,
  );
  assert.equal(
    monthlyStudentFee({
      plan: "Custom",
      subjects: ["English", "Mathematics", "Physics", "Chemistry"],
    }),
    20000,
  );
});

test("Full JAMB Mathematics is billed and enrolled as Further Mathematics", () => {
  assert.deepEqual(
    effectiveSubjects({
      plan: "Full JAMB Package",
      subjects: ["English", "Mathematics", "Physics", "Chemistry"],
    }),
    ["English", "Further Mathematics", "Physics", "Chemistry"],
  );
});

test("Tutor pay uses standard prices, not student discounts", () => {
  assert.equal(standardTutorFee("Mathematics") * 10 * 0.6, 36000);
  assert.equal(standardTutorFee("English") * 10 * 0.6, 21000);
});
