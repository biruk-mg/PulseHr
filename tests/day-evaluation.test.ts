import test from "node:test";
import assert from "node:assert/strict";
import { computePunchWindow, evaluateDay, type DayEvaluationInput } from "../src/server/modules/attendance/day-evaluation";
import { describeShift } from "../src/server/modules/attendance/shift-utils";
import { addDaysYmd, eatDayStart } from "../src/server/shared/eat-time";

const dayShift = describeShift({
  segments: [{ start: "08:30", end: "17:30" }],
  crossesMidnight: false,
  gracePeriodMinutes: 10,
  expectedWorkMins: 480,
})!;
const nightShift = describeShift({
  segments: [{ start: "20:00", end: "04:00" }],
  crossesMidnight: true,
  gracePeriodMinutes: 10,
  expectedWorkMins: 480,
})!;

const at = (ymd: string, hhmm: string) => new Date(`${ymd}T${hhmm}:00+03:00`);
const D = "2026-11-24"; // a Tuesday
const LONG_AFTER = at("2026-12-30", "12:00");

function evalDay(over: Partial<DayEvaluationInput> = {}) {
  const base: DayEvaluationInput = {
    ymd: D,
    todayYmd: "2026-11-27",
    windowEnd: eatDayStart(addDaysYmd(D, 1)),
    now: LONG_AFTER,
    shift: dayShift,
    shiftName: "Day",
    isRestDay: false,
    isUnscheduled: false,
    isHoliday: false,
    onApprovedLeave: false,
    punches: [],
    ...over,
  };
  return evaluateDay(base);
}

test("on time within grace is PRESENT, past grace is LATE by the minutes beyond grace", () => {
  // shift starts 08:30, grace 10 -> 08:40 is on time, 08:55 is 15 min late
  const ok = evalDay({ punches: [at(D, "08:40"), at(D, "17:30")] });
  assert.equal(ok.kind, "WORKED");
  if (ok.kind === "WORKED") {
    assert.equal(ok.status, "PRESENT");
    assert.equal(ok.lateMinutes, 0);
  }
  const late = evalDay({ punches: [at(D, "08:55"), at(D, "17:30")] });
  if (late.kind === "WORKED") {
    assert.equal(late.status, "LATE");
    assert.equal(late.lateMinutes, 15);
  } else assert.fail("expected WORKED");
});

test("arriving early is never negative lateness", () => {
  const r = evalDay({ punches: [at(D, "07:50"), at(D, "17:30")] });
  if (r.kind === "WORKED") assert.equal(r.lateMinutes, 0);
  else assert.fail();
});

test("no punches: absent only for a scheduled shift on a finished day", () => {
  assert.deepEqual(evalDay(), { kind: "EMPTY", status: "ABSENT" });
  // today is not over: nobody is absent yet
  assert.deepEqual(evalDay({ ymd: "2026-11-27" }), { kind: "NO_RECORD" });
  // no schedule at all: never invent an absence
  assert.deepEqual(evalDay({ isUnscheduled: true, shift: null }), { kind: "NO_RECORD" });
  // a day with no shift assigned is not a working day
  assert.deepEqual(evalDay({ shift: null }), { kind: "NO_RECORD" });
});

test("no punches on rest day, holiday or approved leave", () => {
  assert.deepEqual(evalDay({ isRestDay: true }), { kind: "EMPTY", status: "WEEKLY_REST_DAY" });
  assert.deepEqual(evalDay({ isHoliday: true }), { kind: "EMPTY", status: "PUBLIC_HOLIDAY" });
  assert.deepEqual(evalDay({ onApprovedLeave: true }), { kind: "EMPTY", status: "ON_LEAVE" });
  // holiday wins over rest day and leave
  assert.deepEqual(evalDay({ isHoliday: true, isRestDay: true, onApprovedLeave: true }), {
    kind: "EMPTY",
    status: "PUBLIC_HOLIDAY",
  });
});

test("missing OUT punch is an exception only once the day is over", () => {
  const over = evalDay({ punches: [at(D, "08:30")] });
  if (over.kind === "WORKED") assert.equal(over.status, "MISSING_OUT_PUNCH");
  else assert.fail();

  const inProgress = evalDay({
    punches: [at(D, "08:30")],
    now: at(D, "11:00"),
    windowEnd: eatDayStart(addDaysYmd(D, 1)),
  });
  if (inProgress.kind === "WORKED") assert.equal(inProgress.status, "PRESENT");
  else assert.fail();
});

test("working on a rest day is paid as 2.0x and not counted late", () => {
  const r = evalDay({ isRestDay: true, shift: null, punches: [at(D, "10:00"), at(D, "14:00")] });
  if (r.kind === "WORKED") {
    assert.equal(r.status, "WEEKLY_REST_DAY");
    assert.equal(r.lateMinutes, 0);
    assert.equal(r.breakdown.ot20Minutes, 240);
  } else assert.fail();
});

test("overtime flows through: a day shift left two hours late", () => {
  const r = evalDay({ punches: [at(D, "08:30"), at(D, "19:30")] });
  if (r.kind === "WORKED") assert.equal(r.breakdown.ot15Minutes, 120);
  else assert.fail();
});

test("punch windows: plain days are 00:00-24:00 EAT", () => {
  const w = computePunchWindow({ ymd: D, shift: dayShift, isRestDay: false, prevShift: null });
  assert.equal(w.start.toISOString(), eatDayStart(D).toISOString());
  assert.equal(w.end.toISOString(), eatDayStart(addDaysYmd(D, 1)).toISOString());
});

test("overnight shift owns punches until two hours after its end; the next day starts there", () => {
  const night = computePunchWindow({ ymd: D, shift: nightShift, isRestDay: false, prevShift: null });
  // ends 06:00 EAT the next morning (04:00 + 2h)
  assert.equal(night.end.toISOString(), at(addDaysYmd(D, 1), "06:00").toISOString());

  const next = computePunchWindow({ ymd: addDaysYmd(D, 1), shift: dayShift, isRestDay: false, prevShift: nightShift });
  assert.equal(next.start.toISOString(), night.end.toISOString());
});

test("consecutive plain days leave no gap and no overlap", () => {
  const a = computePunchWindow({ ymd: D, shift: dayShift, isRestDay: false, prevShift: null });
  const b = computePunchWindow({ ymd: addDaysYmd(D, 1), shift: dayShift, isRestDay: false, prevShift: dayShift });
  assert.equal(a.end.toISOString(), b.start.toISOString());
});

test("night shift punches 20:00 and 04:30 next day evaluate as one worked day with 30 min night overtime", () => {
  const w = computePunchWindow({ ymd: D, shift: nightShift, isRestDay: false, prevShift: null });
  const r = evaluateDay({
    ymd: D,
    todayYmd: "2026-11-27",
    windowEnd: w.end,
    now: LONG_AFTER,
    shift: nightShift,
    shiftName: "Night",
    isRestDay: false,
    isUnscheduled: false,
    isHoliday: false,
    onApprovedLeave: false,
    punches: [at(D, "20:00"), at(addDaysYmd(D, 1), "04:30")],
  });
  if (r.kind === "WORKED") {
    assert.equal(r.status, "PRESENT");
    assert.equal(r.breakdown.workedMinutes, 510);
    assert.equal(r.breakdown.ot175Minutes, 30);
  } else assert.fail();
});
