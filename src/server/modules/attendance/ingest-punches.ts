import type { Prisma, PunchSource } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { addDaysYmd, toEatYmd } from "@/server/shared/eat-time";
import { recomputeEmployeeDayAttendance } from "./recompute-day";

export interface IncomingPunch {
  biometricUserId: string;
  punchTime: Date;
  verifyMode?: string;
  punchType?: string;
  reason?: string;
}

export interface IngestSummary {
  received: number;
  inserted: number;
  duplicates: number;
  /** Biometric IDs that match no employee yet (kept, and linked automatically once mapped). */
  unmatchedBiometricIds: string[];
  recomputedDays: number;
  exceptions: number;
}

/** A single request may carry at most this many punches. */
export const MAX_PUNCHES_PER_REQUEST = 500;

/**
 * Stores punches idempotently and rebuilds the attendance of every affected day.
 * Re-sending the same punch (device retry, overlapping sync window) is harmless: the
 * (device, biometric id, time) unique key swallows it.
 */
export async function ingestPunches(params: {
  organizationId: string;
  deviceId: string;
  source: PunchSource;
  punches: IncomingPunch[];
  /** Extra context stored with each punch (who entered a manual punch, and why). */
  context?: Record<string, unknown>;
}): Promise<IngestSummary> {
  const { organizationId, deviceId, source, punches } = params;

  const cleaned = punches.map((p) => ({ ...p, biometricUserId: p.biometricUserId.trim() }));
  const bioIds = [...new Set(cleaned.map((p) => p.biometricUserId))];

  const employees = await prisma.employee.findMany({
    where: { organizationId, biometricUserId: { in: bioIds } },
    select: { id: true, biometricUserId: true },
  });
  const employeeByBio = new Map(employees.map((e) => [e.biometricUserId ?? "", e.id]));

  const created = await prisma.biometricPunchLog.createMany({
    data: cleaned.map((p) => ({
      deviceId,
      biometricUserId: p.biometricUserId,
      employeeId: employeeByBio.get(p.biometricUserId) ?? null,
      punchedAt: p.punchTime,
      verifyMode: p.verifyMode ?? null,
      source,
      rawPayload: {
        punchType: p.punchType ?? null,
        ...(p.reason ? { reason: p.reason } : {}),
        ...(params.context ?? {}),
      } as Prisma.InputJsonValue,
    })),
    skipDuplicates: true,
  });

  // Rebuild each affected (employee, day). A punch just after midnight may belong to the
  // previous day's overnight shift, so the previous day is rebuilt too.
  const targets = new Map<string, { employeeId: string; ymd: string }>();
  for (const p of cleaned) {
    const employeeId = employeeByBio.get(p.biometricUserId);
    if (!employeeId) continue;
    const ymd = toEatYmd(p.punchTime);
    for (const day of [ymd, addDaysYmd(ymd, -1)]) {
      targets.set(`${employeeId}|${day}`, { employeeId, ymd: day });
    }
  }

  let exceptions = 0;
  let recomputedDays = 0;
  for (const target of targets.values()) {
    const res = await recomputeEmployeeDayAttendance({
      organizationId,
      employeeId: target.employeeId,
      workDateYmd: target.ymd,
      onlyIfActivity: true,
    });
    if (res?.record) recomputedDays += 1;
    if (res?.record?.status === "MISSING_OUT_PUNCH") exceptions += 1;
  }

  return {
    received: cleaned.length,
    inserted: created.count,
    duplicates: cleaned.length - created.count,
    unmatchedBiometricIds: bioIds.filter((id) => !employeeByBio.has(id)),
    recomputedDays,
    exceptions,
  };
}
