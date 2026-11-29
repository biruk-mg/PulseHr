import { addDaysYmd, eatDayOfWeekIndex } from "@/server/shared/eat-time";

/** Pure roster logic (no database): easy to test. */

export type CellKind = "REST" | "SHIFT" | "NONE";

export interface Cell {
  kind: CellKind;
  shiftTemplateId: string | null;
  source: "OVERRIDE" | "WEEKLY" | "NONE";
}

export interface WeeklyRow {
  isWeeklyRestDay: boolean;
  shiftTemplateId: string | null;
}
export interface OverrideRow {
  isRestDay: boolean;
  shiftTemplateId: string | null;
}

/** Monday on or before the given EAT date. */
export function mondayOf(ymd: string): string {
  const idx = eatDayOfWeekIndex(ymd); // 0 = Sunday .. 6 = Saturday
  return addDaysYmd(ymd, -((idx + 6) % 7));
}

export function weekDays(weekStartYmd: string): string[] {
  return Array.from({ length: 7 }, (_, n) => addDaysYmd(weekStartYmd, n));
}

/** What an employee is actually doing on a date: a one-day override beats the weekly pattern. */
export function effectiveCell(weekly: WeeklyRow | undefined, override: OverrideRow | undefined): Cell {
  if (override) {
    return override.isRestDay
      ? { kind: "REST", shiftTemplateId: null, source: "OVERRIDE" }
      : { kind: "SHIFT", shiftTemplateId: override.shiftTemplateId, source: "OVERRIDE" };
  }
  if (weekly) {
    return weekly.isWeeklyRestDay
      ? { kind: "REST", shiftTemplateId: null, source: "WEEKLY" }
      : { kind: "SHIFT", shiftTemplateId: weekly.shiftTemplateId, source: "WEEKLY" };
  }
  return { kind: "NONE", shiftTemplateId: null, source: "NONE" };
}

export interface SwapPlan {
  a: OverrideRow;
  b: OverrideRow;
}

/** Swapping gives each person the other's day. Both need a real schedule and it must differ. */
export function planSwap(a: Cell, b: Cell): SwapPlan {
  if (a.kind === "NONE" || b.kind === "NONE") {
    throw new Error("Both people need a schedule on that day before they can swap.");
  }
  if (a.kind === b.kind && a.shiftTemplateId === b.shiftTemplateId) {
    throw new Error("They already have the same shift on that day, so there is nothing to swap.");
  }
  const toRow = (c: Cell): OverrideRow => ({ isRestDay: c.kind === "REST", shiftTemplateId: c.shiftTemplateId });
  return { a: toRow(b), b: toRow(a) };
}
