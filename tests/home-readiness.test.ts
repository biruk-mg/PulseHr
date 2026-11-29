import { test } from "node:test";
import assert from "node:assert/strict";
import { buildChecklist, pickDefaultPeriod, type ReadinessInput } from "../src/server/modules/home/readiness";

const base: ReadinessInput = {
  periodMonth: "2026-11",
  branchCount: 2, shiftCount: 3, activeEmployees: 10,
  missingBiometricId: 0, missingSalary: 0, missingSchedule: 0, unmatchedPunches: 0,
  deviceCount: 1, devicesSeenRecently: 1, missingOutPunches: 0, payrollStatus: null,
};

test("fresh organisation: first step is places", () => {
  const c = buildChecklist({ ...base, branchCount: 0, shiftCount: 0, activeEmployees: 0, deviceCount: 0, devicesSeenRecently: 0 });
  assert.equal(c.next?.key, "places");
  assert.equal(c.steps.find((s) => s.key === "finalize")?.status, "locked");
});

test("missing data is flagged on the people step", () => {
  const c = buildChecklist({ ...base, missingBiometricId: 2, missingSalary: 1 });
  const s = c.steps.find((x) => x.key === "people")!;
  assert.equal(s.status, "warn");
  assert.match(s.detail, /2 people have no fingerprint ID/);
  assert.match(s.detail, /1 person has no salary/);
});

test("devices registered but silent is a warning", () => {
  const c = buildChecklist({ ...base, devicesSeenRecently: 0 });
  assert.equal(c.steps.find((s) => s.key === "devices")?.status, "warn");
});

test("payroll progression", () => {
  assert.equal(buildChecklist({ ...base }).next?.key, "payroll");
  const calc = buildChecklist({ ...base, payrollStatus: "CALCULATED" });
  assert.equal(calc.next?.key, "finalize");
  const done = buildChecklist({ ...base, payrollStatus: "FINALIZED" });
  assert.equal(done.next, null);
  assert.equal(done.doneCount, done.total);
});

test("default period: previous month in the first 10 days (EAT)", () => {
  assert.equal(pickDefaultPeriod(new Date("2026-11-05T09:00:00Z")), "2026-10");
  assert.equal(pickDefaultPeriod(new Date("2026-11-29T09:00:00Z")), "2026-11");
  assert.equal(pickDefaultPeriod(new Date("2027-01-03T09:00:00Z")), "2026-12");
});
