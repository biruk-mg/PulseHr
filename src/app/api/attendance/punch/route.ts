import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole } from "@/server/modules/auth/rbac";
import { recordAuditLog } from "@/server/modules/audit/logger";
import { ingestPunches, MAX_PUNCHES_PER_REQUEST } from "@/server/modules/attendance/ingest-punches";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

/**
 * Manual and simulated punches entered by a signed-in manager: the way to fix a
 * MISSING_OUT_PUNCH exception, record someone who forgot to scan, or demo the system.
 * The signed-in manager is recorded on every punch and in the audit log.
 */

const punchSchema = z.object({
  biometricUserId: z.union([z.string(), z.number()]).transform((v) => String(v).trim()).pipe(z.string().min(1)),
  punchTime: z.string().datetime({ offset: true }),
  punchType: z.string().max(40).optional(),
});

const bodySchema = z.union([
  z.object({
    reason: z.string().max(200).optional(),
    punches: z.array(punchSchema).min(1).max(MAX_PUNCHES_PER_REQUEST),
  }),
  punchSchema.extend({ reason: z.string().max(200).optional() }),
]);

/** One virtual device per organisation holds manual punches. Its key can never authenticate. */
async function getManualDevice(organizationId: string) {
  const serialNumber = `MANUAL-${organizationId}`;
  return prisma.biometricDevice.upsert({
    where: { serialNumber },
    update: {},
    create: {
      organizationId,
      serialNumber,
      deviceName: "Manual entry (console)",
      apiKeyHash: "disabled",
    },
  });
}

export async function POST(request: Request) {
  try {
    const session = await requireMinRole("DEPARTMENT_MANAGER");
    const parsed = bodySchema.parse(await request.json());
    const list = "punches" in parsed ? parsed.punches : [parsed];
    const reason = parsed.reason?.trim() || "Entered via console";

    const device = await getManualDevice(session.organizationId);
    const summary = await ingestPunches({
      organizationId: session.organizationId,
      deviceId: device.id,
      source: "MANUAL_OVERRIDE",
      punches: list.map((p) => ({
        biometricUserId: p.biometricUserId,
        punchTime: new Date(p.punchTime),
        punchType: p.punchType,
        reason,
      })),
      context: { enteredById: session.userId, enteredByName: session.fullName },
    });

    await recordAuditLog({
      organizationId: session.organizationId,
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "MANUAL_PUNCH_ENTERED",
      entityType: "BiometricPunchLog",
      details: `${summary.inserted} punch(es) for biometric id(s) ${[...new Set(list.map((p) => p.biometricUserId))].join(", ")} - ${reason}`,
    });

    return ok(summary, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
