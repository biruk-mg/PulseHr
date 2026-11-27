import bcrypt from "bcryptjs";
import { z } from "zod";
import { DayOfWeek, SystemRole } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { canViewCompensation, requireMinRole, requireSession } from "@/server/modules/auth/rbac";
import { DomainError } from "@/server/shared/errors";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const ALL_DAYS: DayOfWeek[] = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
];

const createEmployeeSchema = z.object({
  employeeCode: z.string().min(2),
  biometricUserId: z.string().min(1),
  firstName: z.string().min(2),
  lastName: z.string().min(2),
  email: z.string().optional().nullable(),
  phone: z.string().optional(),
  jobTitle: z.string().min(2),
  role: z.nativeEnum(SystemRole).default("EMPLOYEE"),
  branchId: z.string().min(1),
  departmentId: z.string().min(1),
  baseSalaryEtb: z.coerce.number().min(0),
  transportAllowance: z.coerce.number().min(0).default(0),
  serviceChargePoints: z.coerce.number().min(0).default(1),
  shiftTemplateId: z.string().min(1),
  weeklyRestDay: z.nativeEnum(DayOfWeek).default("SUNDAY"),
  initialPassword: z.string().min(6).default("Pass1234!"),
});

export async function GET() {
  try {
    const session = await requireSession();
    const employees = await prisma.employee.findMany({
      where: { organizationId: String(session.organizationId) },
      include: {
        branch: true,
        department: true,
        weeklySchedules: { include: { shiftTemplate: true } },
      },
      orderBy: { employeeCode: "asc" },
    });

    const sanitized = employees.map((emp) => {
      const showPay = canViewCompensation(session, emp.id);
      return {
        ...emp,
        passwordHash: undefined,
        baseSalaryEtb: showPay ? emp.baseSalaryEtb : null,
        transportAllowance: showPay ? emp.transportAllowance : null,
      };
    });

    return ok(sanitized);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireMinRole("HR_MANAGER");
    const body = await request.json();
    const parsed = createEmployeeSchema.parse(body);

    const existing = await prisma.employee.findFirst({
      where: {
        OR: [
          { email: (parsed.email ? parsed.email.toLowerCase().trim() : ("staff-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6) + "@pulsehr.local")) },
          { organizationId: String(session.organizationId), employeeCode: parsed.employeeCode.trim().toUpperCase() },
          { organizationId: String(session.organizationId), biometricUserId: parsed.biometricUserId.trim() },
        ],
      },
    });

    if (existing) {
      throw new DomainError("Email, Employee Code, or Biometric ID is already in use", "CONFLICT");
    }

    const passwordHash = await bcrypt.hash(parsed.initialPassword, 10);

    const created = await prisma.employee.create({
      data: {
        organizationId: String(session.organizationId),
        branchId: String(parsed.branchId),
        departmentId: String(parsed.departmentId),
        employeeCode: parsed.employeeCode.trim().toUpperCase(),
        biometricUserId: parsed.biometricUserId.trim(),
        firstName: parsed.firstName.trim(),
        lastName: parsed.lastName.trim(),
        email: (parsed.email ? parsed.email.toLowerCase().trim() : ("staff-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6) + "@pulsehr.local")),
        phone: parsed.phone?.trim() || null,
        jobTitle: parsed.jobTitle.trim(),
        role: parsed.role,
        passwordHash,
        hireDate: new Date(),
        baseSalaryEtb: parsed.baseSalaryEtb,
        transportAllowance: parsed.transportAllowance,
        serviceChargePoints: parsed.serviceChargePoints,
        weeklySchedules: {
          create: ALL_DAYS.map((day) => ({
            dayOfWeek: day,
            isWeeklyRestDay: day === parsed.weeklyRestDay,
            shiftTemplateId: day === parsed.weeklyRestDay ? null : parsed.shiftTemplateId,
          })),
        },
      },
      include: {
        branch: true,
        department: true,
        weeklySchedules: { include: { shiftTemplate: true } },
      },
    });

    return ok({ ...created, passwordHash: undefined }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
