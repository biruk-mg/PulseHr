import test from "node:test";
import assert from "node:assert/strict";
import { calculateEthiopianOvertime, pairPunches } from "../src/server/modules/attendance/overtime-engine";

// helper: EAT wall-clock time on 2026-11-24 (a Tuesday) as a Date
const at = (hhmm: string, day = "2026-11-24") => new Date(`${day}T${hhmm}:00+03:00`);

const day = (punches: Date[], extra: Partial<Parameters<typeof calculateEthiopianOvertime>[0]> = {}) =>
  calculateEthiopianOvertime({
    punches,
    scheduledMinutes: 480,
    unpaidBreakMinutes: 60,
    isRestDay: false,
    isHoliday: false,
    shiftName: "Day",
    ...extra,
  });

test("on-time day shift with an unpaid hour: no overtime", () => {
  const r = day([at("08:30"), at("17:30")]);
  assert.equal(r.workedMinutes, 480);
  assert.equal(r.ot15Minutes + r.ot175Minutes, 0);
  assert.equal(r.hasException, false);
});

test("two hours past the end of a day shift is 1.5x overtime", () => {
  const r = day([at("08:30"), at("19:30")]);
  assert.equal(r.workedMinutes, 600);
  assert.equal(r.ot15Minutes, 120);
  assert.equal(r.ot175Minutes, 0);
});

test("overtime after 22:00 is 1.75x, the part before 22:00 is 1.5x", () => {
  // 14:00-23:30, no break, 8h scheduled -> OT is 22:00-23:30 (90 min night)
  const night = day([at("14:00"), at("23:30")], { unpaidBreakMinutes: 0 });
  assert.equal(night.workedMinutes, 570);
  assert.equal(night.ot175Minutes, 90);
  assert.equal(night.ot15Minutes, 0);

  // 14:00-23:30 with only 6h scheduled -> OT starts 20:00: 120 min day + 90 min night
  const mixed = day([at("14:00"), at("23:30")], { unpaidBreakMinutes: 0, scheduledMinutes: 360 });
  assert.equal(mixed.ot15Minutes, 120);
  assert.equal(mixed.ot175Minutes, 90);
});

test("a night shift is not overtime just because it is at night", () => {
  const r = day([at("20:00"), at("04:00", "2026-11-25")], { unpaidBreakMinutes: 0 });
  assert.equal(r.workedMinutes, 480);
  assert.equal(r.ot15Minutes + r.ot175Minutes, 0);
});

test("night shift that runs 30 minutes over", () => {
  const r = day([at("20:00"), at("04:30", "2026-11-25")], { unpaidBreakMinutes: 0 });
  assert.equal(r.ot175Minutes, 30);
});

test("weekly rest day: every minute is 2.0x", () => {
  const r = day([at("09:00"), at("13:00")], { isRestDay: true });
  assert.equal(r.ot20Minutes, 240);
  assert.equal(r.ot15Minutes, 0);
});

test("public holiday beats rest day: every minute is 2.5x", () => {
  const r = day([at("09:00"), at("13:00")], { isRestDay: true, isHoliday: true });
  assert.equal(r.ot25Minutes, 240);
  assert.equal(r.ot20Minutes, 0);
});

test("split shift with four punches and no overtime", () => {
  const r = day([at("11:00"), at("15:00"), at("18:00"), at("22:30")], {
    scheduledMinutes: 510,
    unpaidBreakMinutes: 0,
  });
  assert.equal(r.workedMinutes, 510);
  assert.equal(r.pairsCount, 2);
  assert.equal(r.ot15Minutes + r.ot175Minutes, 0);
});

test("missing OUT punch is an exception and counts only complete pairs", () => {
  const r = day([at("08:30")]);
  assert.equal(r.hasException, true);
  assert.equal(r.workedMinutes, 0);

  const three = day([at("11:00"), at("15:00"), at("18:00")], { unpaidBreakMinutes: 0 });
  assert.equal(three.hasException, true);
  assert.equal(three.workedMinutes, 240);
});

test("device double taps are ignored", () => {
  const r = day([at("08:30"), new Date(at("08:30").getTime() + 20_000), at("17:30")]);
  assert.equal(r.hasException, false);
  assert.equal(r.workedMinutes, 480);
});

test("a 20 hour pair is treated as a missed punch, not as work", () => {
  const r = day([at("06:00"), at("02:00", "2026-11-25")]);
  assert.equal(r.hasException, true);
  assert.equal(r.workedMinutes, 0);
});

test("punches given out of order are sorted", () => {
  const p = pairPunches([at("17:30"), at("08:30")]);
  assert.equal(p.spans.length, 1);
  assert.equal(p.hasDanglingPunch, false);
});

test("a short day does not deduct the break twice", () => {
  // 4 hour half day with an unpaid-hour shift: span is not > 2x break, so no deduction
  const r = day([at("08:30"), at("12:30")]);
  assert.equal(r.workedMinutes, 240);
});

test("break is deducted only when present longer than the paid minutes", () => {
  // 08:30-17:00 is 510 min, longer than the 480 paid: the hour break was taken inside it
  const r = day([at("08:30"), at("17:00")]);
  assert.equal(r.workedMinutes, 450);
  assert.equal(r.ot15Minutes, 0);

  // exactly the paid length: nothing deducted
  const exact = day([at("08:30"), at("16:30")]);
  assert.equal(exact.workedMinutes, 480);
});
