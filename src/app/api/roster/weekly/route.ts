import { z } from "zod";
import { DayOfWeek } from "@prisma/client";
import { requireMinRole } from "@/server/modules/auth/rbac";
import { setWeeklyDay } from "@/server/modules/roster/service";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const schema = z.object({
  employeeId: z.string().min(1),
  dayOfWeek: z.nativeEnum(DayOfWeek),
  change: z.discriminatedUnion("mode", [
    z.object({ mode: z.literal("REST") }),
    z.object({ mode: z.literal("SHIFT"), shiftTemplateId: z.string().min(1) }),
    z.object({ mode: z.literal("CLEAR") }),
  ]),
});

/** Changes one weekday of a person's repeating weekly pattern. */
export async function POST(request: Request) {
  try {
    const session = await requireMinRole("DEPARTMENT_MANAGER");
    const b = schema.parse(await request.json());
    await setWeeklyDay({ organizationId: session.organizationId, ...b });
    return ok({ saved: true });
  } catch (error) {
    return handleApiError(error);
  }
}
