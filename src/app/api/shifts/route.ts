import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole, requireSession } from "@/server/modules/auth/rbac";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

const createShiftSchema = z.object({
  name: z.string().min(2, "Shift name is required"),
  code: z.string().min(2, "Shift code is required").max(20),
  startTime: z.string().regex(timeRegex, "Use HH:MM 24h format"),
  endTime: z.string().regex(timeRegex, "Use HH:MM 24h format"),
  isSplitShift: z.boolean().optional().default(false),
  secondStartTime: z.string().regex(timeRegex).nullable().optional(),
  secondEndTime: z.string().regex(timeRegex).nullable().optional(),
  isOvernight: z.boolean().optional().default(false),
  graceMinutesIn: z.coerce.number().int().min(0).max(120).optional().default(15),
  unpaidBreakMinutes: z.coerce.number().int().min(0).max(240).optional().default(60),
});

export async function GET() {
  try {
    const session = await requireSession();
    const shifts = await prisma.shiftTemplate.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { createdAt: "asc" },
    });
    return ok(shifts);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireMinRole("DEPARTMENT_MANAGER");
    const body = await request.json();
    const parsed = createShiftSchema.parse(body);

    const shift = await prisma.shiftTemplate.create({
      data: {
        organizationId: session.organizationId,
        name: parsed.name.trim(),
        code: parsed.code.trim().toUpperCase(),
        startTime: parsed.startTime,
        endTime: parsed.endTime,
        isSplitShift: parsed.isSplitShift,
        secondStartTime: parsed.isSplitShift ? parsed.secondStartTime || null : null,
        secondEndTime: parsed.isSplitShift ? parsed.secondEndTime || null : null,
        isOvernight: parsed.isOvernight,
        graceMinutesIn: parsed.graceMinutesIn,
        unpaidBreakMinutes: parsed.unpaidBreakMinutes,
      },
    });

    return ok(shift, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
