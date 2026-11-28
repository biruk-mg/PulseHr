import {
  INCOME_TAX_BRACKETS,
  MONTHLY_DAYS_DIVISOR,
  MONTHLY_HOURS_DIVISOR,
  OVERTIME_MULTIPLIERS,
  PENSION_EMPLOYEE_RATE,
  PENSION_EMPLOYER_RATE,
  TRANSPORT_EXEMPT_CAP_ETB,
  TRANSPORT_EXEMPT_RATE,
} from "./config";

/**
 * The single payroll calculation used by PulseHr. All statutory numbers come from ./config.
 *
 * Pay structure (all ETB, monthly):
 *   gross            = base + overtime + service charge + all allowances
 *   attendance cuts  = absence deduction + late deduction     (policy-controlled)
 *   taxable income   = gross - attendance cuts - exempt transport allowance
 *   net              = gross - attendance cuts - income tax - employee pension
 * Pension is on the contractual basic salary.
 */

export interface OvertimeMinutesInput {
  otDay150Minutes: number;
  otNight175Mins: number;
  otRestDay200Mins: number;
  otHoliday250Mins: number;
}

export interface PayrollPolicy {
  deductLateMinutes: boolean;
  deductAbsentDays: boolean;
  /** When false overtime is still tracked on attendance but pays nothing. */
  overtimeEnabled: boolean;
}

export interface EmployeePayrollInput {
  employeeId: string;
  baseSalaryEtb: number;
  transportAllowanceEtb: number;
  mealAllowanceEtb?: number;
  housingAllowanceEtb?: number;
  otherAllowancesEtb?: number;
  pensionEnabled?: boolean;
  overtime: OvertimeMinutesInput;
  lateMinutes: number;
  absentDays: number;
  serviceChargeShareEtb: number;
  policy: PayrollPolicy;
}

export interface EmployeePayrollBreakdown {
  employeeId: string;
  baseSalaryEtb: number;
  overtimePayEtb: number;
  serviceChargePayEtb: number;
  taxableAllowancesEtb: number;
  nonTaxableAllowancesEtb: number;
  lateMinutesCount: number;
  absentDaysCount: number;
  lateDeductionEtb: number;
  absenceDeductionEtb: number;
  grossPayEtb: number;
  taxableIncomeEtb: number;
  incomeTaxEtb: number;
  employeePensionEtb: number;
  employerPensionEtb: number;
  totalDeductionsEtb: number;
  netPayEtb: number;
}

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

function nonNegative(n: number | undefined | null): number {
  return Number.isFinite(n) && (n as number) > 0 ? (n as number) : 0;
}

/** Progressive (marginal) monthly income tax over INCOME_TAX_BRACKETS. */
export function calculateEthiopianIncomeTax(taxableMonthlyIncomeEtb: number): number {
  const income = nonNegative(taxableMonthlyIncomeEtb);
  let tax = 0;
  let lower = 0;
  for (const band of INCOME_TAX_BRACKETS) {
    if (income > lower) {
      tax += (Math.min(income, band.upTo) - lower) * band.rate;
    }
    lower = band.upTo;
    if (income <= band.upTo) break;
  }
  return round2(tax);
}

export function hourlyRateEtb(baseSalaryEtb: number): number {
  return nonNegative(baseSalaryEtb) / MONTHLY_HOURS_DIVISOR;
}

export function calculateOvertimePayEtb(baseSalaryEtb: number, ot: OvertimeMinutesInput): number {
  const rate = hourlyRateEtb(baseSalaryEtb);
  const hours = (m: number) => nonNegative(m) / 60;
  return round2(
    hours(ot.otDay150Minutes) * rate * OVERTIME_MULTIPLIERS.day +
      hours(ot.otNight175Mins) * rate * OVERTIME_MULTIPLIERS.night +
      hours(ot.otRestDay200Mins) * rate * OVERTIME_MULTIPLIERS.restDay +
      hours(ot.otHoliday250Mins) * rate * OVERTIME_MULTIPLIERS.holiday
  );
}

export function calculateEmployeePayroll(input: EmployeePayrollInput): EmployeePayrollBreakdown {
  const base = nonNegative(input.baseSalaryEtb);
  const { policy } = input;

  const overtimePayEtb = policy.overtimeEnabled ? calculateOvertimePayEtb(base, input.overtime) : 0;
  const serviceChargePayEtb = round2(nonNegative(input.serviceChargeShareEtb));

  // Transport allowance is exempt up to the lower of 25% of basic and the cap; the rest is taxable.
  const rawTransport = nonNegative(input.transportAllowanceEtb);
  const exemptCap = Math.min(base * TRANSPORT_EXEMPT_RATE, TRANSPORT_EXEMPT_CAP_ETB);
  const nonTaxableAllowancesEtb = round2(Math.min(rawTransport, exemptCap));
  const taxableAllowancesEtb = round2(
    Math.max(0, rawTransport - nonTaxableAllowancesEtb) +
      nonNegative(input.mealAllowanceEtb) +
      nonNegative(input.housingAllowanceEtb) +
      nonNegative(input.otherAllowancesEtb)
  );

  const lateMinutesCount = Math.max(0, Math.round(nonNegative(input.lateMinutes)));
  const absentDaysCount = Math.max(0, Math.round(nonNegative(input.absentDays)));

  const absenceDeductionEtb = policy.deductAbsentDays
    ? round2(Math.min(base, (base / MONTHLY_DAYS_DIVISOR) * absentDaysCount))
    : 0;
  const lateDeductionEtb = policy.deductLateMinutes
    ? round2(Math.min(Math.max(0, base - absenceDeductionEtb), (hourlyRateEtb(base) / 60) * lateMinutesCount))
    : 0;

  const grossPayEtb = round2(
    base + overtimePayEtb + serviceChargePayEtb + taxableAllowancesEtb + nonTaxableAllowancesEtb
  );

  const attendanceCuts = absenceDeductionEtb + lateDeductionEtb;
  const taxableIncomeEtb = round2(Math.max(0, grossPayEtb - attendanceCuts - nonTaxableAllowancesEtb));
  const incomeTaxEtb = calculateEthiopianIncomeTax(taxableIncomeEtb);

  const pensionOn = input.pensionEnabled !== false;
  const employeePensionEtb = pensionOn ? round2(base * PENSION_EMPLOYEE_RATE) : 0;
  const employerPensionEtb = pensionOn ? round2(base * PENSION_EMPLOYER_RATE) : 0;

  const totalDeductionsEtb = round2(attendanceCuts + incomeTaxEtb + employeePensionEtb);
  const netPayEtb = round2(Math.max(0, grossPayEtb - totalDeductionsEtb));

  return {
    employeeId: input.employeeId,
    baseSalaryEtb: round2(base),
    overtimePayEtb,
    serviceChargePayEtb,
    taxableAllowancesEtb,
    nonTaxableAllowancesEtb,
    lateMinutesCount,
    absentDaysCount,
    lateDeductionEtb,
    absenceDeductionEtb,
    grossPayEtb,
    taxableIncomeEtb,
    incomeTaxEtb,
    employeePensionEtb,
    employerPensionEtb,
    totalDeductionsEtb,
    netPayEtb,
  };
}
