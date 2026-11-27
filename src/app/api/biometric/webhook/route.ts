import { z } from "zod";
import { PunchType } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { recomputeEmployeeDayAttendance } from "@/server/modules/attendance/recompute-day";
import { AppError, UnauthorizedError } from "@/server/shared/errors";
import { handleApiError, ok } from "@/server/shared/http";

const singlePunchSchema = z.object({
  biometricUserId: z.string().min(1),
  punchTime: z.string().datetime(),
  punchType: z.nativeEnum(PunchType).optional().default("AUTO"),
  deviceSerial: z.string().optional().default("ZK-SIM-01"),
  organizationSlug: z.string().optional().default("habesha-table-group"),
});

const webhookPayloadSchema = z.union([
  singlePunchSchema,
  z.object({
    deviceSerial: z.string().optional().default("ZK-SIM-01"),
    organizationSlug: z.string().optional().default("habesha-table-group"),
    punches: z.array(singlePunchSchema).min(1),
  }),
]);

export async function POST(request: Request) {
  try {
    const configuredSecret = process.env.BIOMETRIC_WEBHOOK_SECRET;
    if (configuredSecret && configuredSecret !== "change-me-biometric-secret") {
      const providedSecret = request.headers.get("x-biometric-secret");
      if (providedSecret !== configuredSecret) {
        throw new UnauthorizedError("Invalid x-biometric-secret header");
      }
    }

    const rawBody = await request.json();
    const parsed = webhookPayloadSchema.parse(rawBody);

    const orgSlug = "punches" in parsed ? parsed.organizationSlug : parsed.organizationSlug;
    const org = await prisma.organization.findUnique({ where: { slug: orgSlug } });
    if (!org) {
      throw new AppError(404, "NOT_FOUND", `Organization "${orgSlug}" not found`);
    }

    const deviceSerial = "punches" in parsed ? parsed.deviceSerial : parsed.deviceSerial;
    let device = await prisma.biometricDevice.findFirst({
      where: { organizationId: org.id, serialNumber: deviceSerial },
    });

    if (!device) {
      const branch = await prisma.branch.findFirst({ where: { organizationId: org.id } });
      if (branch) {
        device = await prisma.biometricDevice.create({
          data: {
            organizationId: org.id,
            branchId: branch.id,
            name: `Terminal ${deviceSerial}`,
            serialNumber: deviceSerial,
            vendor: "ZKTeco",
            lastSeenAt: new Date(),
          },
        });
      }
    } else {
      await prisma.biometricDevice.update({
        where: { id: device.id },
        data: { lastSeenAt: new Date() },
      });
    }

    const punchList = "punches" in parsed ? parsed.punches : [parsed];
    const results = [];

    for (const item of punchList) {
      const employee = await prisma.employee.findUnique({
        where: {
          organizationId_biometricUserId: {
            organizationId: org.id,
            biometricUserId: item.biometricUserId.trim(),
          },
        },
      });

      const punchDate = new Date(item.punchTime);

      const log = await prisma.biometricPunchLog.create({
        data: {
          deviceId: device?.id ?? null,
          employeeId: employee?.id ?? null,
          punchTime: punchDate,
          punchType: item.punchType,
          rawPayload: JSON.stringify(item),
        },
      });

      let computed = null;
      if (employee) {
        computed = await recomputeEmployeeDayAttendance({
          organizationId: org.id,
          employeeId: employee.id,
          workDate: punchDate,
        });
      }

      results.push({
        logId: log.id,
        matchedEmployee: employee ? `${employee.firstName} ${employee.lastName}` : null,
        attendanceRecord: computed?.record ?? null,
      });
    }

    return ok({ ingested: results.length, results }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
