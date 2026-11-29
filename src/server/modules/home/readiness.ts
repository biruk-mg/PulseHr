import { addDaysYmd, todayEatYmd } from "@/server/shared/eat-time";

/** Pure logic for the Home checklist: no database access, easy to test. */

export type StepStatus = "done" | "todo" | "warn" | "locked";

export interface ReadinessInput {
  periodMonth: string;
  branchCount: number;
  shiftCount: number;
  activeEmployees: number;
  missingBiometricId: number;
  missingSalary: number;
  missingSchedule: number;
  unmatchedPunches: number;
  deviceCount: number;
  devicesSeenRecently: number;
  missingOutPunches: number;
  /** null = no payroll run exists for the month yet. */
  payrollStatus: "DRAFT" | "CALCULATED" | "FINALIZED" | null;
}

export interface ChecklistStep {
  key: string;
  title: string;
  status: StepStatus;
  detail: string;
  href: string;
  cta: string;
}

export interface Checklist {
  steps: ChecklistStep[];
  doneCount: number;
  total: number;
  next: ChecklistStep | null;
}

/** Current EAT month, or the previous one during the first 10 days (when last month is being paid). */
export function pickDefaultPeriod(now: Date = new Date()): string {
  const today = todayEatYmd(now);
  const day = Number(today.slice(8, 10));
  if (day > 10) return today.slice(0, 7);
  const firstOfMonth = `${today.slice(0, 7)}-01`;
  return addDaysYmd(firstOfMonth, -1).slice(0, 7);
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function buildChecklist(i: ReadinessInput): Checklist {
  const steps: ChecklistStep[] = [];

  const placesOk = i.branchCount > 0 && i.shiftCount > 0;
  steps.push({
    key: "places",
    title: "Set up your places and shifts",
    status: placesOk ? "done" : "todo",
    detail: placesOk
      ? `${plural(i.branchCount, "location", "locations")} and ${plural(i.shiftCount, "shift", "shifts")} ready.`
      : "Add at least one location and one shift so people can be scheduled.",
    href: "/organization",
    cta: placesOk ? "Review" : "Set up",
  });

  const peopleProblems = i.missingBiometricId + i.missingSalary + i.missingSchedule;
  const peopleStatus: StepStatus =
    i.activeEmployees === 0 ? "todo" : peopleProblems === 0 && i.unmatchedPunches === 0 ? "done" : "warn";
  const peopleBits: string[] = [];
  if (i.missingBiometricId) peopleBits.push(`${plural(i.missingBiometricId, "person has", "people have")} no fingerprint ID`);
  if (i.missingSalary) peopleBits.push(`${plural(i.missingSalary, "person has", "people have")} no salary`);
  if (i.missingSchedule) peopleBits.push(`${plural(i.missingSchedule, "person has", "people have")} no weekly schedule`);
  if (i.unmatchedPunches) peopleBits.push(`${plural(i.unmatchedPunches, "punch matches", "punches match")} nobody`);
  steps.push({
    key: "people",
    title: "Everyone is ready to be paid",
    status: peopleStatus,
    detail:
      i.activeEmployees === 0
        ? "Add your employees first."
        : peopleBits.length
          ? peopleBits.join(" · ") + "."
          : `All ${i.activeEmployees} active employees have an ID, salary and schedule.`,
    href: "/people",
    cta: i.activeEmployees === 0 ? "Add people" : peopleBits.length ? "Fix" : "Review",
  });

  const devicesStatus: StepStatus =
    i.deviceCount === 0 ? "todo" : i.devicesSeenRecently === 0 ? "warn" : "done";
  steps.push({
    key: "devices",
    title: "Fingerprint devices are sending punches",
    status: devicesStatus,
    detail:
      i.deviceCount === 0
        ? "No device connected yet. Punches can still be entered by hand."
        : i.devicesSeenRecently === 0
          ? `${plural(i.deviceCount, "device", "devices")} registered, but none has sent anything in the last 48 hours.`
          : `${i.devicesSeenRecently} of ${plural(i.deviceCount, "device", "devices")} active in the last 48 hours.`,
    href: "/devices",
    cta: i.deviceCount === 0 ? "Connect" : "Check",
  });

  steps.push({
    key: "attendance",
    title: "Attendance problems are solved",
    status: i.missingOutPunches === 0 ? "done" : "warn",
    detail:
      i.missingOutPunches === 0
        ? "No missing check-outs this month."
        : `${plural(i.missingOutPunches, "day is", "days are")} missing a check-out.`,
    href: "/attendance",
    cta: i.missingOutPunches === 0 ? "Open" : "Fix",
  });

  const run = i.payrollStatus;
  steps.push({
    key: "payroll",
    title: "Run payroll",
    status: run ? "done" : "todo",
    detail: run ? "Payroll has been calculated." : "Calculate everyone's pay for the month.",
    href: "/payroll",
    cta: run ? "Review" : "Run payroll",
  });

  steps.push({
    key: "finalize",
    title: "Finalize and print payslips",
    status: run === "FINALIZED" ? "done" : run ? "todo" : "locked",
    detail:
      run === "FINALIZED"
        ? "Finalized. Payslips are visible to staff and ready to print."
        : run
          ? "Check the numbers, then finalize to lock the month."
          : "Available after payroll is calculated.",
    href: "/payroll",
    cta: run === "FINALIZED" ? "Print" : "Finalize",
  });

  const doneCount = steps.filter((s) => s.status === "done").length;
  const next = steps.find((s) => s.status === "todo" || s.status === "warn") ?? null;
  return { steps, doneCount, total: steps.length, next };
}
