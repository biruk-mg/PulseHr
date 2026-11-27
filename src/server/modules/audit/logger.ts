import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";

export async function recordAuditLog(params: {
  organizationId: string;
  actorId?: string | null;
  actorName?: string | null;
  actorRole?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: string | null;
  beforeState?: unknown;
  afterState?: unknown;
}) {
  try {
    const afterPayload =
      params.afterState !== undefined
        ? params.afterState
        : {
            ...(params.details ? { details: params.details } : {}),
            ...(params.actorName ? { actorName: params.actorName } : {}),
            ...(params.actorRole ? { actorRole: params.actorRole } : {}),
          };

    await prisma.auditLog.create({
      data: {
        organizationId: params.organizationId,
        actorId: String(params.actorId ?? 'system'),
        action: params.action,
        entityType: params.entityType,
        entityId: String(params.entityId ?? 'unknown'),
        ...(params.beforeState !== undefined
          ? { beforeState: params.beforeState as Prisma.InputJsonValue }
          : {}),
        afterState: afterPayload as Prisma.InputJsonValue,
      },
    });
  } catch {
    // Non-blocking audit logging
  }
}
