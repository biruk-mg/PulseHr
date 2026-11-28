import test from "node:test";
import assert from "node:assert/strict";
import { describeShift, overnightCutoffMinutes, parseSegments } from "../src/server/modules/attendance/shift-utils";

test("parses both stored segment shapes", () => {
  assert.deepEqual(parseSegments([{ start: "08:30", end: "17:30" }]), [{ startMin: 510, endMin: 1050 }]);
  assert.deepEqual(parseSegments([{ startMinutes: 510, endMinutes: 1050 }]), [{ startMin: 510, endMin: 1050 }]);
});

test("a segment ending before it starts crosses midnight", () => {
  assert.deepEqual(parseSegments([{ start: "20:00", end: "04:00" }]), [{ startMin: 1200, endMin: 1680 }]);
});

test("split shift keeps both segments in order", () => {
  const segs = parseSegments([
    { startMinutes: 660, endMinutes: 900 },
    { startMinutes: 1080, endMinutes: 1350 },
  ]);
  assert.equal(segs.length, 2);
  assert.equal(segs[1]!.startMin, 1080);
});

test("garbage input yields no segments", () => {
  assert.deepEqual(parseSegments(null), []);
  assert.deepEqual(parseSegments([{ foo: 1 }, "x", 3]), []);
  assert.equal(describeShift({ segments: [], crossesMidnight: false, gracePeriodMinutes: 10, expectedWorkMins: 480 }), null);
});

test("single segment exposes its unpaid break; split shifts do not", () => {
  const day = describeShift({
    segments: [{ start: "08:30", end: "17:30" }],
    crossesMidnight: false,
    gracePeriodMinutes: 10,
    expectedWorkMins: 480,
  })!;
  assert.equal(day.unpaidBreakMinutes, 60);
  assert.equal(day.startMin, 510);

  const split = describeShift({
    segments: [
      { startMinutes: 660, endMinutes: 900 },
      { startMinutes: 1080, endMinutes: 1350 },
    ],
    crossesMidnight: false,
    gracePeriodMinutes: 10,
    expectedWorkMins: 510,
  })!;
  assert.equal(split.unpaidBreakMinutes, 0);
});

test("overnight cutoff is two hours after the scheduled end, capped at noon", () => {
  const night = describeShift({
    segments: [{ start: "20:00", end: "04:00" }],
    crossesMidnight: true,
    gracePeriodMinutes: 10,
    expectedWorkMins: 480,
  })!;
  assert.equal(night.crossesMidnight, true);
  assert.equal(overnightCutoffMinutes(night), 360);
});
