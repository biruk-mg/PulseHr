import type { DayOfWeek } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { DomainError, NotFoundError } from "@/server/shared/errors";
import { eatDayOfWeekName, isValidYmd, todayEatYmd, ymdToDbDate } from "@/server/shared/eat-time";
import { recomputeEmployeeDayAttendance } from "@/server/modules/attendance/recompute-day";
import { effectiveCell, planSwap, type OverrideRow } from "./roster";

export function assertDate(ymd: string) {
  if (!isValidYmd(ymd)) throw new DomainError("Invalid date", "VALIDATION_ERROR", 422);
}

/** A day inside a finalized payroll month can no longer change. */
async function assertUnlocked(organizationId: string, ymd: string) {
  const run = await prisma.payrollRun.findUnique({
    where: { organizationId_periodMonth: { organizationId, periodMonth: ymd.slice(0, 7) } },
    select: { status: true },
  });
  if (run?.status === "FINALIZED") {
    throw new DomainError(
      `Payroll for ${ymd.slice(0, 7)} is finalized, so schedules for that month are locked.`,
      "LOCKED",
      409
    );
  }
}

async function assertEmployee(organizationId: string, employeeId: string) {
  const e = await prisma.employee.findFirst({ where: { id: employeeId, organizationId }, select: { id: true } });
  if (!e) throw new NotFoundError("Employee");
}

async function assertShift(organizationId: string, shiftTemplateId: string) {
  const s = await prisma.shiftTemplate.findFirst({ where: { id: shiftTemplateId, organizationId }, select: { id: true } });
  if (!s) throw new NotFoundError("Shift");
}

async function refreshDay(organizationId: string, employeeId: string, ymd: string) {
  if (ymd > todayEatYmd()) return; // future days have no attendance yet
  await recomputeEmployeeDayAttendance({ organizationId, employeeId, workDateYmd: ymd, onlyIfActivity: true });
}

export type DayChange =
  | { mode: "REST" }
  | { mode: "SHIFT"; shiftTemplateId: string }
  | { mode: "CLEAR" }; // override: back to the weekly pattern; weekly: no schedule for that weekday

export async function setOverride(p: { organizationId: string; employeeId: string; date: string; change: DayChange; note?: string }) {
  assertDate(p.date);
  await assertEmployee(p.organizationId, p.employeeId);
  await assertUnlocked(p.organizationId, p.date);
  const where = { employeeId_targetDate: { employeeId: p.employeeId, targetDate: ymdToDbDate(p.date) } };
  if (p.change.mode === "CLEAR") {
    await prisma.shiftAssignmentOverride.deleteMany({ where: { employeeId: p.employeeId, targetDate: ymdToDbDate(p.date) } });
  } else {
    if (p.change.mode === "SHIFT") await assertShift(p.organizationId, p.change.shiftTemplateId);
    const data = {
      isRestDay: p.change.mode === "REST",
      shiftTemplateId: p.change.mode === "SHIFT" ? p.change.shiftTemplateId : null,
      note: p.note ?? null,
    };
    await prisma.shiftAssignmentOverride.upsert({
      where,
      update: data,
      create: { employeeId: p.employeeId, targetDate: ymdToDbDate(p.date), ...data },
    });
  }
  await refreshDay(p.organizationId, p.employeeId, p.date);
}

export async function setWeeklyDay(p: { organizationId: string; employeeId: string; dayOfWeek: DayOfWeek; change: DayChange }) {
  await assertEmployee(p.organizationId, p.employeeId);
  const key = { employeeId_dayOfWeek: { employeeId: p.employeeId, dayOfWeek: p.dayOfWeek } };
  if (p.change.mode === "CLEAR") {
    await prisma.employeeWeeklySchedule.deleteMany({ where: { employeeId: p.employeeId, dayOfWeek: p.dayOfWeek } });
    return;
  }
  if (p.change.mode === "SHIFT") await assertShift(p.organizationId, p.change.shiftTemplateId);
  const data = {
    isWeeklyRestDay: p.change.mode === "REST",
    shiftTemplateId: p.change.mode === "SHIFT" ? p.change.shiftTemplateId : null,
  };
  await prisma.employeeWeeklySchedule.upsert({
    where: key,
    update: data,
    create: { employeeId: p.employeeId, dayOfWeek: p.dayOfWeek, ...data },
  });
}

export async function swapDay(p: { organizationId: string; employeeAId: string; employeeBId: string; date: string; note?: string }) {
  assertDate(p.date);
  if (p.employeeAId === p.employeeBId) throw new DomainError("Pick two different people.", "VALIDATION_ERROR", 422);
  await assertEmployee(p.organizationId, p.employeeAId);
  await assertEmployee(p.organizationId, p.employeeBId);
  await assertUnlocked(p.organizationId, p.date);

  const dayOfWeek = eatDayOfWeekName(p.date);
  const targetDate = ymdToDbDate(p.date);
  const load = async (employeeId: string) => {
    const [weekly, override] = await Promise.all([
      prisma.employeeWeeklySchedule.findUnique({ where: { employeeId_dayOfWeek: { employeeId, dayOfWeek } } }),
      prisma.shiftAssignmentOverride.findUnique({ where: { employeeId_targetDate: { employeeId, targetDate } } }),
    ]);
    return effectiveCell(weekly ?? undefined, override ?? undefined);
  };
  const [cellA, cellB] = await Promise.all([load(p.employeeAId), load(p.employeeBId)]);

  let plan;
  try {
    plan = planSwap(cellA, cellB);
  } catch (e) {
    throw new DomainError(e instanceof Error ? e.message : "Cannot swap", "VALIDATION_ERROR", 422);
  }

  const note = p.note?.trim() || "Shift swap";
  const write = (employeeId: string, row: OverrideRow) =>
    prisma.shiftAssignmentOverride.upsert({
      where: { employeeId_targetDate: { employeeId, targetDate } },
      update: { ...row, note },
      create: { employeeId, targetDate, ...row, note },
    });
  await prisma.$transaction([write(p.employeeAId, plan.a), write(p.employeeBId, plan.b)]);
  await Promise.all([refreshDay(p.organizationId, p.employeeAId, p.date), refreshDay(p.organizationId, p.employeeBId, p.date)]);
}
