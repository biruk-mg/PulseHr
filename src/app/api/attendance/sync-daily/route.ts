import { z } from "zod";
import { requireMinRole } from "@/server/modules/auth/rbac";
import { recordAuditLog } from "@/server/modules/audit/logger";
import { recomputeOrganizationDay } from "@/server/modules/attendance/recompute-day";
import { addDaysYmd, isValidYmd, todayEatYmd } from "@/server/shared/eat-time";
import { DomainError } from "@/server/shared/errors";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const syncSchema = z.object({
  /** EAT calendar date, YYYY-MM-DD. Defaults to yesterday: the last day that is fully over. */
  date: z.string().optional(),
});

/**
 * End-of-day close: rebuilds every employee's attendance for one day. Lateness comes from
 * the punches and the shift (see recompute-day), scheduled employees with no punches on a
 * finished day become ABSENT, and an odd number of punches becomes MISSING_OUT_PUNCH.
 */
export async function POST(request: Request) {
  try {
    const session = await requireMinRole("DEPARTMENT_MANAGER");
    const body = await request.json().catch(() => ({}));
    const { date } = syncSchema.parse(body);

    const ymd = (date ?? addDaysYmd(todayEatYmd(), -1)).slice(0, 10);
    if (!isValidYmd(ymd)) throw new DomainError("Use a date in YYYY-MM-DD format.", "VALIDATION_ERROR", 422);

    const summary = await recomputeOrganizationDay({ organizationId: session.organizationId, workDateYmd: ymd });

    await recordAuditLog({
      organizationId: session.organizationId,
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "ATTENDANCE_DAY_CLOSED",
      entityType: "AttendanceRecord",
      details: `Date ${ymd}: ${summary.recomputed} records, ${summary.late} late, ${summary.absent} absent, ${summary.missingOutPunch} missing OUT punch, ${summary.skippedLocked} locked (unchanged)`,
    });

    const { records: _records, ...counts } = summary;
    return ok(counts);
  } catch (error) {
    return handleApiError(error);
  }
}
