export interface OvertimeMinutesInput {
  otDay150Minutes: number;
  otNight175Mins: number;
  otRestDay200Mins: number;
  otHoliday250Mins: number;
}

export interface EmployeePayrollInput {
  employeeId: string;
  baseSalaryEtb: number;
  transportAllowanceEtb: number;
  housingAllowanceEtb?: number;
  otherAllowancesEtb?: number;
  serviceChargePoints: number;
  overtime: OvertimeMinutesInput;
  serviceChargeShareEtb: number;
}

export interface EmployeePayrollBreakdown {
  employeeId: string;
  baseSalaryEtb: number;
  overtimePayEtb: number;
  serviceChargePayEtb: number;
  taxableAllowancesEtb: number;
  nonTaxableAllowancesEtb: number;
  grossPayEtb: number;
  taxableIncomeEtb: number;
  incomeTaxEtb: number;
  employeePensionEtb: number;
  employerPensionEtb: number;
  totalDeductionsEtb: number;
  netPayEtb: number;
}

/**
 * Progressive Ethiopian employment income tax brackets (monthly ETB).
 * Standard monthly brackets:
 * 0 - 600: 0%
 * 601 - 1,650: 10% (deduction 60)
 * 1,651 - 3,200: 15% (deduction 142.50)
 * 3,201 - 5,250: 20% (deduction 302.50)
 * 5,251 - 7,800: 25% (deduction 565)
 * 7,801 - 10,900: 30% (deduction 955)
 * Above 10,900: 35% (deduction 1,500)
 */
export function calculateEthiopianIncomeTax(taxableMonthlyIncomeEtb: number): number {
  const income = Math.max(0, taxableMonthlyIncomeEtb);
  if (income <= 600) return 0;
  if (income <= 1650) return round2(income * 0.1 - 60);
  if (income <= 3200) return round2(income * 0.15 - 142.5);
  if (income <= 5250) return round2(income * 0.2 - 302.5);
  if (income <= 7800) return round2(income * 0.25 - 565);
  if (income <= 10900) return round2(income * 0.3 - 955);
  return round2(income * 0.35 - 1500);
}

export function calculateOvertimePayEtb(baseSalaryEtb: number, ot: OvertimeMinutesInput): number {
  // Standard 22 working days * 8 hours = 176 regular monthly hours
  const hourlyRate = baseSalaryEtb / 176;
  const h150 = (ot.otDay150Minutes || 0) / 60;
  const h175 = (ot.otNight175Mins || 0) / 60;
  const h200 = (ot.otRestDay200Mins || 0) / 60;
  const h250 = (ot.otHoliday250Mins || 0) / 60;

  const totalOt =
    h150 * hourlyRate * 1.5 +
    h175 * hourlyRate * 1.75 +
    h200 * hourlyRate * 2.0 +
    h250 * hourlyRate * 2.5;

  return round2(totalOt);
}

export function calculateEmployeePayroll(input: EmployeePayrollInput): EmployeePayrollBreakdown {
  const baseSalaryEtb = Math.max(0, input.baseSalaryEtb);
  const overtimePayEtb = calculateOvertimePayEtb(baseSalaryEtb, input.overtime);
  const serviceChargePayEtb = round2(Math.max(0, input.serviceChargeShareEtb));

  // Transport allowance up to 1/4 of basic salary (capped at 2,200 ETB/mo) is commonly exempt;
  // excess transport + other cash allowances are treated as taxable.
  const rawTransport = Math.max(0, input.transportAllowanceEtb || 0);
  const exemptTransportCap = Math.min(baseSalaryEtb * 0.25, 2200);
  const nonTaxableAllowancesEtb = round2(Math.min(rawTransport, exemptTransportCap));
  const taxableAllowancesEtb = round2(
    Math.max(0, rawTransport - nonTaxableAllowancesEtb) +
      Math.max(0, input.housingAllowanceEtb || 0) +
      Math.max(0, input.otherAllowancesEtb || 0)
  );

  const grossPayEtb = round2(
    baseSalaryEtb + overtimePayEtb + serviceChargePayEtb + taxableAllowancesEtb + nonTaxableAllowancesEtb
  );

  // Pension contributions based on basic salary (7% employee, 11% employer)
  const employeePensionEtb = round2(baseSalaryEtb * 0.07);
  const employerPensionEtb = round2(baseSalaryEtb * 0.11);

  // Taxable employment income excludes exempt allowances
  const taxableIncomeEtb = round2(Math.max(0, grossPayEtb - nonTaxableAllowancesEtb));
  const incomeTaxEtb = calculateEthiopianIncomeTax(taxableIncomeEtb);

  const totalDeductionsEtb = round2(incomeTaxEtb + employeePensionEtb);
  const netPayEtb = round2(Math.max(0, grossPayEtb - totalDeductionsEtb));

  return {
    employeeId: input.employeeId,
    baseSalaryEtb: round2(baseSalaryEtb),
    overtimePayEtb,
    serviceChargePayEtb,
    taxableAllowancesEtb,
    nonTaxableAllowancesEtb,
    grossPayEtb,
    taxableIncomeEtb,
    incomeTaxEtb,
    employeePensionEtb,
    employerPensionEtb,
    totalDeductionsEtb,
    netPayEtb,
  };
}

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}
