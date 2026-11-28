/**
 * Every statutory number the payroll engine uses lives here, so a rule change is a
 * one-file edit. Bump PAYROLL_RULES_VERSION whenever any value changes: it is stored
 * on each payroll run so an old run can always be traced to the rules that produced it.
 *
 * STATUS OF THESE VALUES
 *  - Income tax brackets: match the monthly table in force from July 2025 (PwC tax summaries,
 *    PaySpace). Confirm against the current proclamation before the first real payroll.
 *  - Pension 7% employee / 11% employer of basic salary: standard private-sector rates.
 *  - Transport allowance exemption (25% of basic, max 2,200 ETB): carried over from the earlier
 *    engine, NOT re-verified against the 2025 amendment.
 *  - Overtime multipliers: 1.5 / 1.75 / 2.0 / 2.5 as used by the earlier engine; WageIndicator
 *    states them inconsistently for night and holiday work.
 *  - MONTHLY_HOURS_DIVISOR 208 (26 working days x 8 h, i.e. a 48-hour week): the two earlier
 *    engines disagreed (176 and 240). Confirm with an accountant.
 *  - Whether employee pension is deducted before tax is not modelled: tax is on pay excluding
 *    exempt allowances, as before. Confirm.
 */
export const PAYROLL_RULES_VERSION = "2025-07-r1";

export interface TaxBracket {
  /** Upper bound of the band, in ETB per month (inclusive). */
  upTo: number;
  rate: number;
}

export const INCOME_TAX_BRACKETS: readonly TaxBracket[] = [
  { upTo: 2000, rate: 0 },
  { upTo: 4000, rate: 0.15 },
  { upTo: 7000, rate: 0.2 },
  { upTo: 10000, rate: 0.25 },
  { upTo: 14000, rate: 0.3 },
  { upTo: Number.POSITIVE_INFINITY, rate: 0.35 },
];

export const PENSION_EMPLOYEE_RATE = 0.07;
export const PENSION_EMPLOYER_RATE = 0.11;

export const TRANSPORT_EXEMPT_RATE = 0.25;
export const TRANSPORT_EXEMPT_CAP_ETB = 2200;

export const OVERTIME_MULTIPLIERS = {
  day: 1.5,
  night: 1.75,
  restDay: 2.0,
  holiday: 2.5,
} as const;

/** Monthly salary / this = hourly rate (used for overtime and late deductions). */
export const MONTHLY_HOURS_DIVISOR = 208;
/** Monthly salary / this = one day's pay (used for absence deductions). */
export const MONTHLY_DAYS_DIVISOR = 30;
