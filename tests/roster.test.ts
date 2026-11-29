import { test } from "node:test";
import assert from "node:assert/strict";
import { effectiveCell, mondayOf, planSwap, weekDays } from "../src/server/modules/roster/roster";

test("week starts on Monday (EAT dates)", () => {
  assert.equal(mondayOf("2026-11-29"), "2026-11-23"); // Sunday -> previous Monday
  assert.equal(mondayOf("2026-11-23"), "2026-11-23");
  assert.equal(mondayOf("2026-11-25"), "2026-11-23");
  assert.deepEqual(weekDays("2026-11-23")[6], "2026-11-29");
});

test("override beats weekly pattern; nothing means NONE", () => {
  const weekly = { isWeeklyRestDay: false, shiftTemplateId: "morning" };
  assert.equal(effectiveCell(weekly, undefined).shiftTemplateId, "morning");
  const o = effectiveCell(weekly, { isRestDay: true, shiftTemplateId: null });
  assert.equal(o.kind, "REST");
  assert.equal(o.source, "OVERRIDE");
  assert.equal(effectiveCell(undefined, undefined).kind, "NONE");
});

test("swap exchanges the two days", () => {
  const a = effectiveCell({ isWeeklyRestDay: false, shiftTemplateId: "morning" }, undefined);
  const b = effectiveCell({ isWeeklyRestDay: true, shiftTemplateId: null }, undefined);
  const plan = planSwap(a, b);
  assert.deepEqual(plan.a, { isRestDay: true, shiftTemplateId: null });
  assert.deepEqual(plan.b, { isRestDay: false, shiftTemplateId: "morning" });
});

test("swap refuses identical or unscheduled days", () => {
  const m = effectiveCell({ isWeeklyRestDay: false, shiftTemplateId: "morning" }, undefined);
  assert.throws(() => planSwap(m, m), /nothing to swap/);
  assert.throws(() => planSwap(m, effectiveCell(undefined, undefined)), /need a schedule/);
});
