import { requireSession } from "@/server/modules/auth/rbac";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireSession();
    return ok(session);
  } catch (error) {
    return handleApiError(error);
  }
}
