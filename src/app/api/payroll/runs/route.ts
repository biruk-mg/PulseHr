import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole, requireSession } from "@/server/modules/auth/rbac";
import {
  calculateEmployeePayroll,
  round2,
} from "@/server/modules/payroll/ethiopian-tax";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const createRunSchema = z.object({
  periodMonth: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM format, e.g. 2026-11")
    .default(() => new Date().toISOString().slice(0, 7)),
  serviceChargePoolEtb: z.coerce.number().min(0).default(0),
});

export async function GET() {
  try {
    const session = await requireSession();
    const runs = await prisma.payrollRun.findMany({
      where: { organizationId: session.organizationId },
      include: {
        payslips: {
          include: {
            employee: {
              select: {
                id: true,
                employeeCode: true,
                firstName: true,
                lastName: true,
                jobTitle: true,
              },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { periodMonth: "desc" },
    });

    const isFinanceRole = session.role === "SUPER_ADMIN" || session.role === "HR_MANAGER";
    const filtered = runs.map((run) => ({
      ...run,
      payslips: isFinanceRole
        ? run.payslips
        : run.payslips.filter((p) => p.employeeId === session.userId),
    }));

    return ok(filtered);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireMinRole("HR_MANAGER");
    const body = await request.json().catch(() => ({}));
    const { periodMonth, serviceChargePoolEtb } = createRunSchema.parse(body);

    const [yearStr, monthStr] = periodMonth.split("-");
    const year = Number(yearStr);
    const monthIndex = Number(monthStr) - 1;
    const periodStart = new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0, 0));
    const periodEnd = new Date(Date.UTC(year, monthIndex + 1, 0, 23, 59, 59, 999));

    const [employees, attendanceRows] = await Promise.all([
      prisma.employee.findMany({
        where: {
          organizationId: session.organizationId,
          status: { in: ["ACTIVE", "PROBATION"] },
        },
        orderBy: { employeeCode: "asc" },
      }),
      prisma.attendanceRecord.findMany({
        where: {
          employee: { organizationId: session.organizationId },
          workDate: { gte: periodStart, lte: periodEnd },
        },
      }),
    ]);

    const totalPoints = employees.reduce(
      (sum, emp) => sum + Math.max(0, emp.serviceChargePoints || 0),
      0
    );

    const otByEmployee = new Map<
      string,
      {
        otDay150Minutes: number;
        otNight175Mins: number;
        otRestDay200Mins: number;
        otHoliday250Mins: number;
      }
    >();

    for (const row of attendanceRows) {
      const prev = otByEmployee.get(row.employeeId) ?? {
        otDay150Minutes: 0,
        otNight175Mins: 0,
        otRestDay200Mins: 0,
        otHoliday250Mins: 0,
      };
      prev.otDay150Minutes += row.otDay150Minutes || 0;
      prev.otNight175Mins += row.otNight175Mins || 0;
      prev.otRestDay200Mins += row.otRestDay200Mins || 0;
      prev.otHoliday250Mins += row.otHoliday250Mins || 0;
      otByEmployee.set(row.employeeId, prev);
    }

    const breakdowns = employees.map((emp) => {
      const share =
        totalPoints > 0 && serviceChargePoolEtb > 0
          ? round2((serviceChargePoolEtb * (emp.serviceChargePoints || 0)) / totalPoints)
          : 0;

      const ot = otByEmployee.get(emp.id) ?? {
        otDay150Minutes: 0,
        otNight175Mins: 0,
        otRestDay200Mins: 0,
        otHoliday250Mins: 0,
      };

      return calculateEmployeePayroll({
        employeeId: emp.id,
        baseSalaryEtb: emp.baseSalaryEtb,
        transportAllowanceEtb: emp.transportAllowanceEtb,
        housingAllowanceEtb: emp.housingAllowanceEtb,
        otherAllowancesEtb: emp.otherAllowancesEtb,
        serviceChargePoints: emp.serviceChargePoints,
        overtime: ot,
        serviceChargeShareEtb: share,
      });
    });

    const totalGrossEtb = round2(breakdowns.reduce((s, b) => s + b.grossPayEtb, 0));
    const totalTaxEtb = round2(breakdowns.reduce((s, b) => s + b.incomeTaxEtb, 0));
    const totalEmployeePensionEtb = round2(
      breakdowns.reduce((s, b) => s + b.employeePensionEtb, 0)
    );
    const totalEmployerPensionEtb = round2(
      breakdowns.reduce((s, b) => s + b.employerPensionEtb, 0)
    );
    const totalNetEtb = round2(breakdowns.reduce((s, b) => s + b.netPayEtb, 0));

    const existingRun = await prisma.payrollRun.findUnique({
      where: {
        organizationId_periodMonth: {
          organizationId: session.organizationId,
          periodMonth,
        },
      },
    });

    const run = existingRun
      ? await prisma.$transaction(async (tx) => {
          await tx.payslip.deleteMany({ where: { payrollRunId: existingRun.id } });
          return tx.payrollRun.update({
            where: { id: existingRun.id },
            data: {
              serviceChargePoolEtb: round2(serviceChargePoolEtb),
              totalGrossEtb,
              totalTaxEtb,
              totalEmployeePensionEtb,
              totalEmployerPensionEtb,
              totalNetEtb,
              status: "CALCULATED",
              payslips: {
                create: breakdowns.map((b) => ({
                  employeeId: b.employeeId,
                  baseSalaryEtb: b.baseSalaryEtb,
                  overtimePayEtb: b.overtimePayEtb,
                  serviceChargePayEtb: b.serviceChargePayEtb,
                  allowancesEtb: round2(b.taxableAllowancesEtb + b.nonTaxableAllowancesEtb),
                  grossPayEtb: b.grossPayEtb,
                  taxableIncomeEtb: b.taxableIncomeEtb,
                  incomeTaxEtb: b.incomeTaxEtb,
                  employeePensionEtb: b.employeePensionEtb,
                  employerPensionEtb: b.employerPensionEtb,
                  netPayEtb: b.netPayEtb,
                })),
              },
            },
            include: {
              payslips: {
                include: {
                  employee: {
                    select: {
                      id: true,
                      employeeCode: true,
                      firstName: true,
                      lastName: true,
                      jobTitle: true,
                    },
                  },
                },
              },
            },
          });
        })
      : await prisma.payrollRun.create({
          data: {
            organizationId: session.organizationId,
            periodMonth,
            serviceChargePoolEtb: round2(serviceChargePoolEtb),
            totalGrossEtb,
            totalTaxEtb,
            totalEmployeePensionEtb,
            totalEmployerPensionEtb,
            totalNetEtb,
            status: "CALCULATED",
            payslips: {
              create: breakdowns.map((b) => ({
                employeeId: b.employeeId,
                baseSalaryEtb: b.baseSalaryEtb,
                overtimePayEtb: b.overtimePayEtb,
                serviceChargePayEtb: b.serviceChargePayEtb,
                allowancesEtb: round2(b.taxableAllowancesEtb + b.nonTaxableAllowancesEtb),
                grossPayEtb: b.grossPayEtb,
                taxableIncomeEtb: b.taxableIncomeEtb,
                incomeTaxEtb: b.incomeTaxEtb,
                employeePensionEtb: b.employeePensionEtb,
                employerPensionEtb: b.employerPensionEtb,
                netPayEtb: b.netPayEtb,
              })),
            },
          },
          include: {
            payslips: {
              include: {
                employee: {
                  select: {
                    id: true,
                    employeeCode: true,
                    firstName: true,
                    lastName: true,
                    jobTitle: true,
                  },
                },
              },
            },
          },
        });

    return ok(run, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
