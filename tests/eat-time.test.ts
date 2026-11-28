import test from "node:test";
import assert from "node:assert/strict";
import {
  addDaysYmd,
  dbDateToYmd,
  eatDayOfWeekName,
  eatDayStart,
  eatHour,
  isValidYmd,
  monthRangeYmd,
  toEatYmd,
  ymdToDbDate,
} from "../src/server/shared/eat-time";

test("a punch at 00:30 EAT belongs to the EAT day, not the UTC day", () => {
  // 2026-11-27 21:30 UTC is 2026-11-28 00:30 in Addis Ababa
  assert.equal(toEatYmd(new Date("2026-11-27T21:30:00Z")), "2026-11-28");
  assert.equal(toEatYmd(new Date("2026-11-27T20:59:00Z")), "2026-11-27");
});

test("eatDayStart is 21:00 UTC of the previous day", () => {
  assert.equal(eatDayStart("2026-11-28").toISOString(), "2026-11-27T21:00:00.000Z");
});

test("db date round trip and day arithmetic", () => {
  assert.equal(dbDateToYmd(ymdToDbDate("2026-02-28")), "2026-02-28");
  assert.equal(addDaysYmd("2026-02-28", 1), "2026-03-01");
  assert.equal(addDaysYmd("2026-01-01", -1), "2025-12-31");
});

test("day of week uses the EAT calendar date", () => {
  assert.equal(eatDayOfWeekName("2026-11-28"), "SATURDAY");
  assert.equal(eatDayOfWeekName("2026-11-29"), "SUNDAY");
});

test("eatHour", () => {
  assert.equal(eatHour(new Date("2026-11-27T19:00:00Z")), 22);
  assert.equal(eatHour(new Date("2026-11-27T02:59:00Z")), 5);
});

test("month range and ymd validation", () => {
  assert.deepEqual(monthRangeYmd("2026-02"), { start: "2026-02-01", end: "2026-02-28" });
  assert.deepEqual(monthRangeYmd("2026-12"), { start: "2026-12-01", end: "2026-12-31" });
  assert.equal(isValidYmd("2026-02-30"), false);
  assert.equal(isValidYmd("2026-11-28"), true);
  assert.equal(isValidYmd("28-11-2026"), false);
});
