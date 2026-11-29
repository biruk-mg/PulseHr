import { z } from "zod";
import { requireMinRole } from "@/server/modules/auth/rbac";
import { setOverride } from "@/server/modules/roster/service";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const schema = z.object({
  employeeId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  change: z.discriminatedUnion("mode", [
    z.object({ mode: z.literal("REST") }),
    z.object({ mode: z.literal("SHIFT"), shiftTemplateId: z.string().min(1) }),
    z.object({ mode: z.literal("CLEAR") }),
  ]),
  note: z.string().max(200).optional(),
});

/** One-day change for one person (sick cover, special event, day off). */
export async function POST(request: Request) {
  try {
    const session = await requireMinRole("DEPARTMENT_MANAGER");
    const b = schema.parse(await request.json());
    await setOverride({ organizationId: session.organizationId, employeeId: b.employeeId, date: b.date, change: b.change, note: b.note });
    return ok({ saved: true });
  } catch (error) {
    return handleApiError(error);
  }
}
