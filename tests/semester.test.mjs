import assert from "node:assert/strict";
import settings, { inSemester } from "../data/settings.js";
const { hoursFor } = await import("../lib/util.js");
if (settings.semester) {
  const { from, to } = settings.semester;
  assert.ok(inSemester(from) && inSemester(to));
  assert.equal(hoursFor(from), null, "första semesterdagen stängd");
  assert.equal(hoursFor(to), null, "sista semesterdagen stängd");
  assert.ok(settings.closedDates.includes(from) && settings.closedDates.includes(to));
}
assert.equal(inSemester("2020-01-01"), false);
console.log("semester.test: OK");
