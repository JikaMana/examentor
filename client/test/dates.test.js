import test from "node:test";
import assert from "node:assert/strict";
import { weekLabel, weekTitle } from "../src/lib/dates.js";

test("latest week uses the This week label", () => {
  assert.equal(weekLabel(6, 6), "This week");
  assert.equal(weekTitle("Mathematics · Week 6", 6, 6), "Mathematics · This week");
});

test("other weeks keep their numbered labels", () => {
  assert.equal(weekLabel(5, 6), "Week 5");
  assert.equal(weekTitle("Week 5 · Mathematics", 5, 6), "Week 5 · Mathematics");
});
