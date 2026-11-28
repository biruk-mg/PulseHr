import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateEmployeePayroll,
  calculateEthiopianIncomeTax,
  calculateOvertimePayEtb,
  type EmployeePayrollInput,
} from "../src/server/modules/payroll/ethiopian-tax";

const noOt = { otDay150Minutes: 0, otNight175Mins: 0, otRestDay200Mins: 0, otHoliday250Mins: 0 };
const policy = { deductAbsentDays: true, deductLateMinutes: false, overtimeEnabled: true };

function input(over: Partial<EmployeePayrollInput> = {}): EmployeePayrollInput {
  return {
    employeeId: "e1",
    baseSalaryEtb: 28000,
    transportAllowanceEtb: 3500,
    overtime: noOt,
    lateMinutes: 0,
    absentDays: 0,
    serviceChargeShareEtb: 0,
    policy,
    ...over,
  };
}

test("income tax at the bracket edges (hand calculated)", () => {
  assert.equal(calculateEthiopianIncomeTax(0), 0);
  assert.equal(calculateEthiopianIncomeTax(2000), 0);
  assert.equal(calculateEthiopianIncomeTax(4000), 300); // 2000 * 15%
  assert.equal(calculateEthiopianIncomeTax(7000), 900); // + 3000 * 20% = 600
  assert.equal(calculateEthiopianIncomeTax(10000), 1650); // + 3000 * 25% = 750
  assert.equal(calculateEthiopianIncomeTax(14000), 2850); // + 4000 * 30% = 1200
  assert.equal(calculateEthiopianIncomeTax(20000), 4950); // + 6000 * 35% = 2100
});

test("marginal calculation equals the 'rate x income - deduction' form for every birr", () => {
  const table: Array<[number, number, number]> = [
    [4000, 0.15, 300],
    [7000, 0.2, 500],
    [10000, 0.25, 850],
    [14000, 0.3, 1350],
    [Infinity, 0.35, 2050],
  ];
  for (let income = 2001; income <= 30000; income += 137) {
    const row = table.find(([upTo]) => income <= upTo)!;
    const expected = Math.round((income * row[1] - row[2]) * 100) / 100;
    assert.equal(calculateEthiopianIncomeTax(income), expected, `income ${income}`);
  }
});

test("full payslip for a 28,000 base with 3,500 transport (hand calculated)", () => {
  const r = calculateEmployeePayroll(input());
  assert.equal(r.nonTaxableAllowancesEtb, 2200); // min(25% of 28000 = 7000, cap 2200)
  assert.equal(r.taxableAllowancesEtb, 1300);
  assert.equal(r.grossPayEtb, 31500);
  assert.equal(r.taxableIncomeEtb, 29300); // 31500 - 2200
  assert.equal(r.incomeTaxEtb, 8205); // 2850 + 15300 * 35%
  assert.equal(r.employeePensionEtb, 1960);
  assert.equal(r.employerPensionEtb, 3080);
  assert.equal(r.netPayEtb, 21335); // 31500 - 8205 - 1960
});

test("absence is deducted at one thirtieth of base per day and lowers taxable income", () => {
  const r = calculateEmployeePayroll(input({ baseSalaryEtb: 9000, transportAllowanceEtb: 0, absentDays: 3 }));
  assert.equal(r.absenceDeductionEtb, 900);
  assert.equal(r.grossPayEtb, 9000);
  assert.equal(r.taxableIncomeEtb, 8100);
  // tax on 8100: 300 + 600 + 1100 * 25% = 1175
  assert.equal(r.incomeTaxEtb, 1175);
  assert.equal(r.netPayEtb, 9000 - 900 - 1175 - 630);
});

test("policy switches control late and absence deductions", () => {
  const off = calculateEmployeePayroll(
    input({ baseSalaryEtb: 9000, transportAllowanceEtb: 0, absentDays: 3, lateMinutes: 120, policy: { ...policy, deductAbsentDays: false } })
  );
  assert.equal(off.absenceDeductionEtb, 0);
  assert.equal(off.lateDeductionEtb, 0);
  assert.equal(off.absentDaysCount, 3); // still reported on the payslip

  const on = calculateEmployeePayroll(
    input({ baseSalaryEtb: 20800, transportAllowanceEtb: 0, lateMinutes: 120, policy: { ...policy, deductLateMinutes: true } })
  );
  // hourly = 20800 / 208 = 100, so 2 hours late = 200
  assert.equal(on.lateDeductionEtb, 200);
});

test("deductions can never exceed base salary", () => {
  const r = calculateEmployeePayroll(input({ baseSalaryEtb: 3000, transportAllowanceEtb: 0, absentDays: 45 }));
  assert.equal(r.absenceDeductionEtb, 3000);
  assert.ok(r.netPayEtb >= 0);
});

test("overtime pay uses base/208 and the four multipliers", () => {
  // hourly = 20800 / 208 = 100
  const pay = calculateOvertimePayEtb(20800, {
    otDay150Minutes: 120, // 2h x 100 x 1.5 = 300
    otNight175Mins: 60, // 1h x 100 x 1.75 = 175
    otRestDay200Mins: 240, // 4h x 100 x 2 = 800
    otHoliday250Mins: 60, // 1h x 100 x 2.5 = 250
  });
  assert.equal(pay, 1525);
});

test("overtime is tracked but pays nothing when the organisation disables it", () => {
  const ot = { ...noOt, otDay150Minutes: 600 };
  const enabled = calculateEmployeePayroll(input({ overtime: ot }));
  const disabled = calculateEmployeePayroll(input({ overtime: ot, policy: { ...policy, overtimeEnabled: false } }));
  assert.ok(enabled.overtimePayEtb > 0);
  assert.equal(disabled.overtimePayEtb, 0);
});

test("employees with pension switched off pay no pension", () => {
  const r = calculateEmployeePayroll(input({ pensionEnabled: false }));
  assert.equal(r.employeePensionEtb, 0);
  assert.equal(r.employerPensionEtb, 0);
});

test("garbage numbers cannot produce negative or NaN pay", () => {
  const r = calculateEmployeePayroll(
    input({ baseSalaryEtb: -5, transportAllowanceEtb: Number.NaN, lateMinutes: -10, absentDays: -1 })
  );
  for (const v of Object.values(r)) {
    if (typeof v === "number") assert.ok(Number.isFinite(v) && v >= 0);
  }
});
