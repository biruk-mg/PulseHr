import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole } from "@/server/modules/auth/rbac";
import { recordAuditLog } from "@/server/modules/audit/logger";
import { handleApiError, ok } from "@/server/shared/http";

const runPayrollSchema = z.object({
  periodMonth: z.string().regex(/^\d{4}-\d{2}$/),
  serviceChargePoolEtb: z.number().min(0).default(0),
});

function calculateProgressiveTaxEtb(taxableMonthlyEtb: number): number {
  if (taxableMonthlyEtb <= 2000) return 0;
  if (taxableMonthlyEtb <= 4000) return taxableMonthlyEtb * 0.15 - 300;
  if (taxableMonthlyEtb <= 7000) return taxableMonthlyEtb * 0.2 - 500;
  if (taxableMonthlyEtb <= 10000) return taxableMonthlyEtb * 0.25 - 850;
  if (taxableMonthlyEtb <= 14000) return taxableMonthlyEtb * 0.3 - 1350;
  return taxableMonthlyEtb * 0.35 - 2050;
}

export async function POST(request: Request) {
  try {
    const session = await requireMinRole("HR_MANAGER");
    const body = await request.json();
    const { periodMonth, serviceChargePoolEtb } = runPayrollSchema.parse(body);

    const [yearStr, monthStr] = periodMonth.split("-");
    const year = Number(yearStr);
    const month = Number(monthStr);
    const startDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59));

    const [org, employees, attendance] = await Promise.all([
      prisma.organization.findUnique({ where: { id: session.organizationId } }),
      prisma.employee.findMany({
        where: { organizationId: session.organizationId, status: "ACTIVE" },
      }),
      prisma.attendanceRecord.findMany({
        where: {
          employee: { organizationId: session.organizationId },
          workDate: { gte: startDate, lte: endDate },
        },
      }),
    ]);

    const deductLate = (org as any)?.deductLateMinutes ?? false;
    const deductAbsent = (org as any)?.deductAbsentDays ?? true;

    const totalPoints = employees.reduce((acc, e) => acc + (e.serviceChargePoints || 0), 0);

    const payrollRun = await prisma.payrollRun.upsert({
      where: {
        organizationId_periodMonth: {
          organizationId: session.organizationId,
          periodMonth,
        },
      },
      update: {
        serviceChargePoolEtb,
        status: "CALCULATED",
      },
      create: {
        organizationId: session.organizationId,
        periodMonth,
        serviceChargePoolEtb,
        status: "CALCULATED",
      },
    });

    let totalGross = 0;
    let totalTax = 0;
    let totalEmpPension = 0;
    let totalEmprPension = 0;
    let totalNet = 0;

    for (const emp of employees) {
      const empAtt = attendance.filter((a) => a.employeeId === emp.id);
      const lateMinutesCount = empAtt.reduce((sum, a) => sum + (a.lateMinutes || 0), 0);
      const absentDaysCount = empAtt.filter((a) => a.status === "ABSENT").length;

      const ot150Mins = empAtt.reduce((sum, a) => sum + (a.otDay150Minutes || 0), 0);
      const ot175Mins = empAtt.reduce((sum, a) => sum + (a.otNight175Mins || 0), 0);
      const ot200Mins = empAtt.reduce((sum, a) => sum + (a.otRestDay200Mins || 0), 0);
      const ot250Mins = empAtt.reduce((sum, a) => sum + (a.otHoliday250Mins || 0), 0);

      const hourlyRate = emp.baseSalaryEtb / 240;
      const minuteRate = hourlyRate / 60;
      const dailyRate = emp.baseSalaryEtb / 30;

      const overtimePayEtb = Number(
        (
          (ot150Mins / 60) * hourlyRate * 1.5 +
          (ot175Mins / 60) * hourlyRate * 1.75 +
          (ot200Mins / 60) * hourlyRate * 2.0 +
          (ot250Mins / 60) * hourlyRate * 2.5
        ).toFixed(2)
      );

      const serviceChargePayEtb =
        totalPoints > 0 && serviceChargePoolEtb > 0
          ? Number(((serviceChargePoolEtb * (emp.serviceChargePoints || 0)) / totalPoints).toFixed(2))
          : 0;

      const allowancesEtb = Number(
        (
          (emp.transportAllowance || 0) +
          (emp.mealAllowanceEtb || 0) +
          (emp.housingAllowanceEtb || 0) +
          (emp.otherAllowanceEtb || 0)
        ).toFixed(2)
      );

      const lateDeductionEtb = deductLate
        ? Number((lateMinutesCount * minuteRate).toFixed(2))
        : 0;
      const absenceDeductionEtb = deductAbsent
        ? Number((absentDaysCount * dailyRate).toFixed(2))
        : 0;

      const grossPayEtb = Number(
        Math.max(
          0,
          emp.baseSalaryEtb +
            allowancesEtb +
            overtimePayEtb +
            serviceChargePayEtb -
            lateDeductionEtb -
            absenceDeductionEtb
        ).toFixed(2)
      );

      const taxableIncomeEtb = Number(
        Math.max(0, grossPayEtb - (emp.transportAllowance || 0)).toFixed(2)
      );

      const incomeTaxEtb = Number(calculateProgressiveTaxEtb(taxableIncomeEtb).toFixed(2));
      const employeePensionEtb = emp.pensionEnabled
        ? Number((emp.baseSalaryEtb * 0.07).toFixed(2))
        : 0;
      const employerPensionEtb = emp.pensionEnabled
        ? Number((emp.baseSalaryEtb * 0.11).toFixed(2))
        : 0;

      const netPayEtb = Number(
        Math.max(0, grossPayEtb - incomeTaxEtb - employeePensionEtb).toFixed(2)
      );

      await prisma.payslip.upsert({
        where: {
          payrollRunId_employeeId: {
            payrollRunId: payrollRun.id,
            employeeId: emp.id,
          },
        },
        update: {
          baseSalaryEtb: emp.baseSalaryEtb,
          overtimePayEtb,
          serviceChargePayEtb,
          allowancesEtb,
          lateMinutesCount,
          absentDaysCount,
          lateDeductionEtb,
          absenceDeductionEtb,
          grossPayEtb,
          taxableIncomeEtb,
          incomeTaxEtb,
          employeePensionEtb,
          employerPensionEtb,
          netPayEtb,
        },
        create: {
          payrollRunId: payrollRun.id,
          employeeId: emp.id,
          baseSalaryEtb: emp.baseSalaryEtb,
          overtimePayEtb,
          serviceChargePayEtb,
          allowancesEtb,
          lateMinutesCount,
          absentDaysCount,
          lateDeductionEtb,
          absenceDeductionEtb,
          grossPayEtb,
          taxableIncomeEtb,
          incomeTaxEtb,
          employeePensionEtb,
          employerPensionEtb,
          netPayEtb,
        },
      });

      totalGross += grossPayEtb;
      totalTax += incomeTaxEtb;
      totalEmpPension += employeePensionEtb;
      totalEmprPension += employerPensionEtb;
      totalNet += netPayEtb;
    }

    const updatedRun = await prisma.payrollRun.update({
      where: { id: payrollRun.id },
      data: {
        totalGrossEtb: Number(totalGross.toFixed(2)),
        totalTaxEtb: Number(totalTax.toFixed(2)),
        totalEmployeePensionEtb: Number(totalEmpPension.toFixed(2)),
        totalEmployerPensionEtb: Number(totalEmprPension.toFixed(2)),
        totalNetEtb: Number(totalNet.toFixed(2)),
      },
      include: {
        payslips: {
          include: {
            employee: {
              select: {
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

    await recordAuditLog({
      organizationId: session.organizationId,
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "PAYROLL_RUN_CALCULATED",
      entityType: "PayrollRun",
      entityId: updatedRun.id,
      details:
        "Period " +
        periodMonth +
        " • Gross " +
        updatedRun.totalGrossEtb.toFixed(2) +
        " ETB • Net " +
        updatedRun.totalNetEtb.toFixed(2) +
        " ETB",
    });

    return ok(updatedRun);
  } catch (error) {
    return handleApiError(error);
  }
}
