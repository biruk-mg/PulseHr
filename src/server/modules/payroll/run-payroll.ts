import { prisma } from "@/server/db/prisma";
import { DomainError } from "@/server/shared/errors";
import { dbDateToYmd, monthRangeYmd, todayEatYmd, ymdToDbDate } from "@/server/shared/eat-time";
import { PAYROLL_RULES_VERSION } from "./config";
import {
  calculateEmployeePayroll,
  round2,
  type EmployeePayrollBreakdown,
  type OvertimeMinutesInput,
} from "./ethiopian-tax";

export const PAYSLIP_EMPLOYEE_SELECT = {
  id: true,
  employeeCode: true,
  firstName: true,
  lastName: true,
  jobTitle: true,
} as const;

const NO_OVERTIME: OvertimeMinutesInput = {
  otDay150Minutes: 0,
  otNight175Mins: 0,
  otRestDay200Mins: 0,
  otHoliday250Mins: 0,
};

export function periodBounds(periodMonth: string) {
  const { start, end } = monthRangeYmd(periodMonth);
  return { startYmd: start, endYmd: end, start: ymdToDbDate(start), end: ymdToDbDate(end) };
}

/**
 * Calculates (or recalculates) one month of payroll for an organisation from attendance.
 * A FINALIZED run can never be recalculated; reopen it first.
 * Returns the saved run plus human-readable warnings about data that may make it wrong.
 */
export async function calculatePayrollRun(params: {
  organizationId: string;
  periodMonth: string;
  serviceChargePoolEtb: number;
}) {
  const { organizationId, periodMonth } = params;
  const { start, end, startYmd, endYmd } = periodBounds(periodMonth);

  const existing = await prisma.payrollRun.findUnique({
    where: { organizationId_periodMonth: { organizationId, periodMonth } },
  });
  if (existing?.status === "FINALIZED") {
    throw new DomainError(
      `Payroll for ${periodMonth} is finalized and cannot be recalculated. Ask a super admin to reopen it first.`,
      "RUN_FINALIZED",
      409
    );
  }

  const [org, employees, attendanceRows] = await Promise.all([
    prisma.organization.findUniqueOrThrow({ where: { id: organizationId } }),
    prisma.employee.findMany({
      where: {
        organizationId,
        status: { in: ["ACTIVE", "ON_LEAVE"] },
        hireDate: { lte: new Date(end.getTime() + 24 * 60 * 60 * 1000 - 1) },
      },
      include: { weeklySchedules: { select: { shiftTemplateId: true } } },
      orderBy: { employeeCode: "asc" },
    }),
    prisma.attendanceRecord.findMany({
      where: { employee: { organizationId }, workDate: { gte: start, lte: end } },
    }),
  ]);

  const servicePool = org.enableServiceCharge ? Math.max(0, params.serviceChargePoolEtb) : 0;
  const totalPoints = employees.reduce((sum, e) => sum + Math.max(0, e.serviceChargePoints || 0), 0);

  const byEmployee = new Map<string, { ot: OvertimeMinutesInput; lateMinutes: number; absentDays: number }>();
  for (const row of attendanceRows) {
    const acc = byEmployee.get(row.employeeId) ?? { ot: { ...NO_OVERTIME }, lateMinutes: 0, absentDays: 0 };
    acc.ot.otDay150Minutes += row.otDay150Minutes;
    acc.ot.otNight175Mins += row.otNight175Mins;
    acc.ot.otRestDay200Mins += row.otRestDay200Mins;
    acc.ot.otHoliday250Mins += row.otHoliday250Mins;
    acc.lateMinutes += row.lateMinutes;
    if (row.status === "ABSENT") acc.absentDays += 1;
    byEmployee.set(row.employeeId, acc);
  }

  const policy = {
    deductLateMinutes: org.deductLateMinutes,
    deductAbsentDays: org.deductAbsentDays,
    overtimeEnabled: org.overtimeEnabled,
  };

  const breakdowns: EmployeePayrollBreakdown[] = employees.map((emp) => {
    const acc = byEmployee.get(emp.id);
    const share =
      totalPoints > 0 && servicePool > 0
        ? round2((servicePool * Math.max(0, emp.serviceChargePoints || 0)) / totalPoints)
        : 0;
    return calculateEmployeePayroll({
      employeeId: emp.id,
      baseSalaryEtb: emp.baseSalaryEtb,
      transportAllowanceEtb: emp.transportAllowance,
      mealAllowanceEtb: emp.mealAllowanceEtb,
      housingAllowanceEtb: emp.housingAllowanceEtb,
      otherAllowancesEtb: emp.otherAllowanceEtb,
      pensionEnabled: emp.pensionEnabled,
      overtime: acc?.ot ?? NO_OVERTIME,
      lateMinutes: acc?.lateMinutes ?? 0,
      absentDays: acc?.absentDays ?? 0,
      serviceChargeShareEtb: share,
      policy,
    });
  });

  const sum = (pick: (b: EmployeePayrollBreakdown) => number) =>
    round2(breakdowns.reduce((s, b) => s + pick(b), 0));

  const payslipData = breakdowns.map((b) => ({
    employeeId: b.employeeId,
    baseSalaryEtb: b.baseSalaryEtb,
    overtimePayEtb: b.overtimePayEtb,
    serviceChargePayEtb: b.serviceChargePayEtb,
    allowancesEtb: round2(b.taxableAllowancesEtb + b.nonTaxableAllowancesEtb),
    lateMinutesCount: b.lateMinutesCount,
    absentDaysCount: b.absentDaysCount,
    lateDeductionEtb: b.lateDeductionEtb,
    absenceDeductionEtb: b.absenceDeductionEtb,
    grossPayEtb: b.grossPayEtb,
    taxableIncomeEtb: b.taxableIncomeEtb,
    incomeTaxEtb: b.incomeTaxEtb,
    employeePensionEtb: b.employeePensionEtb,
    employerPensionEtb: b.employerPensionEtb,
    netPayEtb: b.netPayEtb,
  }));

  const totals = {
    serviceChargePoolEtb: round2(servicePool),
    totalGrossEtb: sum((b) => b.grossPayEtb),
    totalTaxEtb: sum((b) => b.incomeTaxEtb),
    totalEmployeePensionEtb: sum((b) => b.employeePensionEtb),
    totalEmployerPensionEtb: sum((b) => b.employerPensionEtb),
    totalNetEtb: sum((b) => b.netPayEtb),
    status: "CALCULATED",
    rulesVersion: PAYROLL_RULES_VERSION,
  };

  const run = await prisma.$transaction(async (tx) => {
    let runId: string;
    if (existing) {
      await tx.payslip.deleteMany({ where: { payrollRunId: existing.id } });
      await tx.payrollRun.update({ where: { id: existing.id }, data: totals });
      runId = existing.id;
    } else {
      const created = await tx.payrollRun.create({ data: { organizationId, periodMonth, ...totals } });
      runId = created.id;
    }
    await tx.payslip.createMany({ data: payslipData.map((p) => ({ ...p, payrollRunId: runId })) });
    return tx.payrollRun.findUniqueOrThrow({
      where: { id: runId },
      include: {
        payslips: {
          include: { employee: { select: PAYSLIP_EMPLOYEE_SELECT } },
          orderBy: { createdAt: "asc" },
        },
      },
    });
  });

  // ---- Warnings: things that can make this run wrong, shown to whoever runs it --------------
  const warnings: string[] = [];
  if (endYmd >= todayEatYmd()) {
    warnings.push(`${periodMonth} has not ended yet. Attendance for the remaining days is not in this run.`);
  }
  if (attendanceRows.length === 0) {
    warnings.push("There are no attendance records in this period, so no one has attendance-based pay or deductions.");
  }
  const missingOut = attendanceRows.filter((r) => r.status === "MISSING_OUT_PUNCH").length;
  if (missingOut > 0) {
    warnings.push(
      `${missingOut} attendance record(s) have a missing OUT punch. Add the missing punch before finalizing; worked time and overtime for those days are understated.`
    );
  }
  const unscheduled = employees.filter((e) => !e.weeklySchedules.some((s) => s.shiftTemplateId)).length;
  if (unscheduled > 0) {
    warnings.push(
      `${unscheduled} employee(s) have no weekly shift schedule, so their absences and lateness are not tracked.`
    );
  }
  const noSalary = employees.filter((e) => !(e.baseSalaryEtb > 0)).length;
  if (noSalary > 0) warnings.push(`${noSalary} employee(s) have a base salary of 0.`);
  const midPeriodHires = employees.filter((e) => dbDateToYmd(e.hireDate) > startYmd).length;
  if (midPeriodHires > 0) {
    warnings.push(`${midPeriodHires} employee(s) were hired during this period. Salary is not prorated for part months.`);
  }
  if (!org.overtimeEnabled) {
    warnings.push("Overtime pay is switched off for this organisation: overtime is recorded but not paid.");
  }

  return { run, warnings };
}
