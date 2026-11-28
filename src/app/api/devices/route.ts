import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole } from "@/server/modules/auth/rbac";
import { recordAuditLog } from "@/server/modules/audit/logger";
import { generateDeviceKey, hashDeviceKey, isKeyHash } from "@/server/modules/biometric/device-auth";
import { DomainError, NotFoundError } from "@/server/shared/errors";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const MANUAL_PREFIX = "MANUAL-";

const createSchema = z.object({
  serialNumber: z.string().trim().min(3).max(80),
  deviceName: z.string().trim().min(2).max(120),
  branchId: z.string().min(1).optional(),
});

const rotateSchema = z.object({ id: z.string().min(1) });

/** Lists registered biometric devices. Keys are never returned. */
export async function GET() {
  try {
    const session = await requireMinRole("HR_MANAGER");
    const devices = await prisma.biometricDevice.findMany({
      where: { organizationId: session.organizationId, NOT: { serialNumber: { startsWith: MANUAL_PREFIX } } },
      include: { branch: { select: { id: true, name: true } } },
      orderBy: { createdAt: "asc" },
    });
    return ok(
      devices.map((d) => ({
        id: d.id,
        serialNumber: d.serialNumber,
        deviceName: d.deviceName,
        branch: d.branch,
        lastHeartbeat: d.lastHeartbeat,
        // false for devices created before per-device keys existed: rotate to issue one
        hasKey: isKeyHash(d.apiKeyHash),
      }))
    );
  } catch (error) {
    return handleApiError(error);
  }
}

/** Registers a device and returns its API key ONCE. */
export async function POST(request: Request) {
  try {
    const session = await requireMinRole("HR_MANAGER");
    const parsed = createSchema.parse(await request.json());

    if (parsed.serialNumber.toUpperCase().startsWith(MANUAL_PREFIX)) {
      throw new DomainError(`Serial numbers starting with ${MANUAL_PREFIX} are reserved.`, "VALIDATION_ERROR", 422);
    }
    if (parsed.branchId) {
      const branch = await prisma.branch.findFirst({
        where: { id: parsed.branchId, organizationId: session.organizationId },
      });
      if (!branch) throw new NotFoundError("Branch");
    }
    const taken = await prisma.biometricDevice.findUnique({ where: { serialNumber: parsed.serialNumber } });
    if (taken) throw new DomainError("A device with this serial number is already registered.", "CONFLICT", 409);

    const apiKey = generateDeviceKey();
    const device = await prisma.biometricDevice.create({
      data: {
        organizationId: session.organizationId,
        branchId: parsed.branchId ?? null,
        serialNumber: parsed.serialNumber,
        deviceName: parsed.deviceName,
        apiKeyHash: hashDeviceKey(apiKey),
      },
    });

    await recordAuditLog({
      organizationId: session.organizationId,
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "DEVICE_REGISTERED",
      entityType: "BiometricDevice",
      entityId: device.id,
      details: `Registered ${device.deviceName} (${device.serialNumber})`,
    });

    return ok({ id: device.id, serialNumber: device.serialNumber, deviceName: device.deviceName, apiKey }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

/** Issues a new key for an existing device (the old key stops working immediately). */
export async function PATCH(request: Request) {
  try {
    const session = await requireMinRole("HR_MANAGER");
    const { id } = rotateSchema.parse(await request.json());

    const device = await prisma.biometricDevice.findFirst({
      where: { id, organizationId: session.organizationId, NOT: { serialNumber: { startsWith: MANUAL_PREFIX } } },
    });
    if (!device) throw new NotFoundError("Device");

    const apiKey = generateDeviceKey();
    await prisma.biometricDevice.update({ where: { id: device.id }, data: { apiKeyHash: hashDeviceKey(apiKey) } });

    await recordAuditLog({
      organizationId: session.organizationId,
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "DEVICE_KEY_ROTATED",
      entityType: "BiometricDevice",
      entityId: device.id,
      details: `Rotated key for ${device.deviceName} (${device.serialNumber})`,
    });

    return ok({ id: device.id, serialNumber: device.serialNumber, apiKey });
  } catch (error) {
    return handleApiError(error);
  }
}
