import { z } from "zod";
import { DayOfWeek } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { requireMinRole } from "@/server/modules/auth/rbac";
import { NotFoundError } from "@/server/shared/errors";
import { handleApiError, ok } from "@/server/shared/http";

const scheduleEntrySchema = z.object({
  dayOfWeek: z.nativeEnum(DayOfWeek),
  isWeeklyRestDay: z.boolean(),
  shiftTemplateId: z.string().nullable().optional(),
});

const updateScheduleSchema = z.object({
  schedules: z.array(scheduleEntrySchema).length(7, "Provide all 7 days of the week"),
});

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireMinRole("DEPARTMENT_MANAGER");
    const { id } = await context.params;
    const body = await request.json();
    const { schedules } = updateScheduleSchema.parse(body);

    const employee = await prisma.employee.findFirst({
      where: { id, organizationId: session.organizationId },
    });

    if (!employee) {
      throw new NotFoundError("Employee not found in your organization");
    }

    await prisma.$transaction(
      schedules.map((entry) =>
        prisma.employeeWeeklySchedule.upsert({
          where: {
            employeeId_dayOfWeek: {
              employeeId: employee.id,
              dayOfWeek: entry.dayOfWeek,
            },
          },
          update: {
            isWeeklyRestDay: entry.isWeeklyRestDay,
            shiftTemplateId: entry.isWeeklyRestDay ? null : entry.shiftTemplateId || null,
          },
          create: {
            employeeId: employee.id,
            dayOfWeek: entry.dayOfWeek,
            isWeeklyRestDay: entry.isWeeklyRestDay,
            shiftTemplateId: entry.isWeeklyRestDay ? null : entry.shiftTemplateId || null,
          },
        })
      )
    );

    const updated = await prisma.employeeWeeklySchedule.findMany({
      where: { employeeId: employee.id },
      include: { shiftTemplate: true },
    });

    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
