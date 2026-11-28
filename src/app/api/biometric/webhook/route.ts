import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { ingestPunches, MAX_PUNCHES_PER_REQUEST } from "@/server/modules/attendance/ingest-punches";
import { extractDeviceKey, verifyDeviceKey } from "@/server/modules/biometric/device-auth";
import { UnauthorizedError } from "@/server/shared/errors";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

/**
 * Punch ingestion for biometric terminals (or the bridge program that reads them).
 *
 * Authentication is per device: send the device's serial in `x-device-serial` (or the
 * body's `deviceSerial`) and its key in `x-device-key` (or `Authorization: Bearer`).
 * The organisation is taken from the registered device, never from the request, so one
 * tenant cannot write punches into another. Register devices with POST /api/devices.
 */

const punchSchema = z.object({
  biometricUserId: z.union([z.string(), z.number()]).transform((v) => String(v).trim()).pipe(z.string().min(1)),
  punchTime: z.string().datetime({ offset: true }),
  punchType: z.string().max(40).optional(),
  verifyMode: z.string().max(40).optional(),
});

const bodySchema = z.union([
  z.object({
    deviceSerial: z.string().optional(),
    punches: z.array(punchSchema).min(1).max(MAX_PUNCHES_PER_REQUEST),
  }),
  punchSchema.extend({ deviceSerial: z.string().optional() }),
]);

/** Allowed clock drift for punches that claim to be in the future. */
const FUTURE_TOLERANCE_MS = 10 * 60 * 1000;

export async function POST(request: Request) {
  try {
    const key = extractDeviceKey(request.headers);
    const rawBody: unknown = await request.json().catch(() => null);
    const bodySerial =
      rawBody && typeof rawBody === "object" && "deviceSerial" in rawBody
        ? String((rawBody as { deviceSerial?: unknown }).deviceSerial ?? "")
        : "";
    const serial = (request.headers.get("x-device-serial") ?? bodySerial).trim();

    // One generic message for every failure so the endpoint does not reveal which serials exist.
    const deny = () => new UnauthorizedError("Invalid device credentials");
    if (!key || !serial) throw deny();

    const device = await prisma.biometricDevice.findUnique({ where: { serialNumber: serial } });
    if (!device || !verifyDeviceKey(key, device.apiKeyHash)) throw deny();

    const parsed = bodySchema.parse(rawBody);
    const list = "punches" in parsed ? parsed.punches : [parsed];

    const now = Date.now();
    const accepted = list
      .map((p) => ({
        biometricUserId: p.biometricUserId,
        punchTime: new Date(p.punchTime),
        punchType: p.punchType,
        verifyMode: p.verifyMode,
      }))
      .filter((p) => p.punchTime.getTime() <= now + FUTURE_TOLERANCE_MS);
    const rejectedFuture = list.length - accepted.length;

    const summary = await ingestPunches({
      organizationId: device.organizationId,
      deviceId: device.id,
      source: "BIOMETRIC_WEBHOOK",
      punches: accepted,
    });

    await prisma.biometricDevice.update({
      where: { id: device.id },
      data: { lastHeartbeat: new Date() },
    });

    return ok({ ...summary, rejectedFuture }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
