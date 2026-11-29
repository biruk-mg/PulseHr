import { z } from "zod";
import { requireMinRole } from "@/server/modules/auth/rbac";
import { swapDay } from "@/server/modules/roster/service";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const schema = z.object({
  employeeAId: z.string().min(1),
  employeeBId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().max(200).optional(),
});

/** Two people exchange their schedule for one date. */
export async function POST(request: Request) {
  try {
    const session = await requireMinRole("DEPARTMENT_MANAGER");
    const b = schema.parse(await request.json());
    await swapDay({ organizationId: session.organizationId, ...b });
    return ok({ swapped: true });
  } catch (error) {
    return handleApiError(error);
  }
}
