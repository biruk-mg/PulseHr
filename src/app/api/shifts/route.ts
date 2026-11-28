import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole, requireSession } from "@/server/modules/auth/rbac";
import { recordAuditLog } from "@/server/modules/audit/logger";
import { DomainError } from "@/server/shared/errors";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

function parseTimeTo24h(raw: unknown): string | null {
  const s = String(raw ?? "").trim();
  if (!s) return null;

  const ampmMatch = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i);
  if (ampmMatch) {
    let hour = Number(ampmMatch[1]);
    const minute = Number(ampmMatch[2]);
    const period = (ampmMatch[3] ?? 'AM').toUpperCase();
    if (hour < 1 || hour > 12 || minute < 0 || minute > 59) return null;
    if (period === "AM") {
      hour = hour === 12 ? 0 : hour;
    } else {
      hour = hour === 12 ? 12 : hour + 12;
    }
    return String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0");
  }

  const h24Match = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (h24Match) {
    const hour = Number(h24Match[1]);
    const minute = Number(h24Match[2]);
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    return String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0");
  }

  return null;
}

function toMinutes(hhmm: string): number {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function computeExpectedWorkMins(
  startTime: string,
  endTime: string,
  breakMinutes: number,
  isOvernight: boolean
): number {
  let startMin = toMinutes(startTime);
  let endMin = toMinutes(endTime);
  if (isOvernight || endMin <= startMin) {
    endMin += 24 * 60;
  }
  const gross = Math.max(0, endMin - startMin);
  return Math.max(0, gross - breakMinutes);
}

const timeFieldSchema = z.preprocess(
  (val) => parseTimeTo24h(val) ?? val,
  z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Invalid time format")
);

const createShiftSchema = z.object({
  branchId: z.string().min(1, "Please choose a location or branch"),
  name: z.string().min(2).max(120),
  startTime: timeFieldSchema,
  endTime: timeFieldSchema,
  breakMinutes: z.coerce.number().int().min(0).max(240).default(60),
  graceMinutes: z.coerce.number().int().min(0).max(120).optional(),
  isOvernight: z.boolean().default(false),
});

function formatShiftForUi(shift: {
  id: string;
  name: string;
  branchId?: string | null;
  gracePeriodMinutes: number;
  expectedWorkMins: number;
  crossesMidnight: boolean;
  segments: unknown;
}) {
  const segs = Array.isArray(shift.segments) ? (shift.segments as Array<{ start?: string; end?: string; isOvernight?: boolean }>) : [];
  const first = segs[0] ?? {};
  const startTime = first.start ?? "08:00";
  const endTime = first.end ?? "17:00";
  const isOvernight = Boolean(first.isOvernight ?? shift.crossesMidnight);
  const startMin = toMinutes(startTime);
  let endMin = toMinutes(endTime);
  if (isOvernight || endMin <= startMin) endMin += 24 * 60;
  const breakMinutes = Math.max(0, endMin - startMin - shift.expectedWorkMins);

  return {
    ...shift,
    startTime,
    endTime,
    breakMinutes,
    graceMinutes: shift.gracePeriodMinutes,
    isOvernight,
  };
}

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get("branchId") || undefined;

    const shifts = await prisma.shiftTemplate.findMany({
      where: {
        organizationId: String(session.organizationId),
        ...(branchId ? { branchId } : {}),
      },
      include: {
        branch: { select: { id: true, name: true } },
      },
      orderBy: { name: "asc" },
    });
    return ok(shifts.map(formatShiftForUi));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireMinRole("HR_MANAGER");
    const body = await request.json();
    const parsed = createShiftSchema.parse(body);

    const branch = await prisma.branch.findFirst({
      where: { id: parsed.branchId, organizationId: String(session.organizationId) },
    });
    if (!branch) {
      throw new DomainError("Selected location or branch not found.", "404");
    }

    const org = await prisma.organization.findUnique({
      where: { id: String(session.organizationId) },
      select: { gracePeriodMinutes: true },
    });
    const defaultGrace = org?.gracePeriodMinutes ?? 10;

    const crossesMidnight =
      parsed.isOvernight || toMinutes(parsed.endTime) <= toMinutes(parsed.startTime);

    const segments = [
      {
        start: parsed.startTime,
        end: parsed.endTime,
        isOvernight: crossesMidnight,
      },
    ];

    const expectedWorkMins = computeExpectedWorkMins(
      parsed.startTime,
      parsed.endTime,
      parsed.breakMinutes,
      crossesMidnight
    );

    const shift = await prisma.shiftTemplate.create({
      data: {
        organizationId: String(session.organizationId),
        branchId: branch.id,
        name: parsed.name.trim(),
        gracePeriodMinutes: parsed.graceMinutes ?? defaultGrace,
        expectedWorkMins,
        crossesMidnight,
        segments,
      },
      include: {
        branch: { select: { id: true, name: true } },
      },
    });

    await recordAuditLog({
      organizationId: String(session.organizationId),
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "SHIFT_CREATED",
      entityType: "ShiftTemplate",
      entityId: shift.id,
      details:
        "Created shift '" +
        shift.name +
        "' (" +
        parsed.startTime +
        "-" +
        parsed.endTime +
        ") for branch " +
        branch.name,
    });

    return ok(formatShiftForUi(shift), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
