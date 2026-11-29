import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Circle, AlertTriangle, Lock, ArrowRight } from "lucide-react";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { PulseHrShell } from "@/components/PulseHrShell";
import { buildChecklist, pickDefaultPeriod, type StepStatus } from "@/server/modules/home/readiness";
import { gatherReadiness } from "@/server/modules/home/gather";

export const dynamic = "force-dynamic";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function monthLabel(ym: string) {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  return `${MONTHS[m - 1]} ${y}`;
}

function recentMonths(current: string): string[] {
  const [y, m] = current.split("-").map(Number) as [number, number];
  return [0, 1, 2, 3, 4, 5].map((back) => {
    const d = new Date(Date.UTC(y, m - 1 - back, 1));
    return d.toISOString().slice(0, 7);
  });
}

const ICON: Record<StepStatus, { Icon: typeof Circle; cls: string }> = {
  done: { Icon: CheckCircle2, cls: "text-emerald-600" },
  todo: { Icon: Circle, cls: "text-gray-400" },
  warn: { Icon: AlertTriangle, cls: "text-amber-600" },
  locked: { Icon: Lock, cls: "text-gray-300" },
};

export default async function HomePage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const isHr = session.role === "SUPER_ADMIN" || session.role === "HR_MANAGER";
  const [org, headcount, attendanceCount] = await Promise.all([
    prisma.organization.findUnique({ where: { id: session.organizationId } }),
    prisma.employee.count({ where: { organizationId: session.organizationId } }),
    prisma.attendanceRecord.count({ where: { employee: { organizationId: session.organizationId } } }),
  ]);
  const shell = {
    fullName: session.fullName,
    role: session.role,
    orgName: org?.name ?? "Organization",
    headcount,
    attendanceCount,
  };

  if (!isHr) {
    return (
      <PulseHrShell {...shell}>
        <h1 className="text-2xl font-bold tracking-tight">Welcome, {session.fullName.split(" ")[0]}</h1>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { href: "/payroll", title: "My payslips", text: "See and print your finalized payslips." },
            { href: "/attendance", title: "My attendance", text: "Check your punches and hours." },
          ].map((c) => (
            <Link key={c.href} href={c.href} className="rounded-xl border border-gray-200 bg-white p-5 hover:border-[#260D29] transition">
              <div className="font-semibold">{c.title}</div>
              <p className="text-sm text-gray-600 mt-1">{c.text}</p>
            </Link>
          ))}
        </div>
      </PulseHrShell>
    );
  }

  const params = await searchParams;
  const def = pickDefaultPeriod();
  const period = params.month && /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month) ? params.month : def;
  const checklist = buildChecklist(await gatherReadiness(session.organizationId, period));
  const pct = Math.round((checklist.doneCount / checklist.total) * 100);

  return (
    <PulseHrShell {...shell}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{monthLabel(period)} payroll</h1>
          <p className="text-sm text-gray-600 mt-1">Work through these steps, top to bottom. Each one tells you what is left.</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {recentMonths(def).map((m) => (
            <Link
              key={m}
              href={`/workspace?month=${m}`}
              className={
                "px-3 py-1.5 rounded-lg text-xs font-semibold border " +
                (m === period ? "bg-[#260D29] text-white border-[#260D29]" : "bg-white text-gray-700 border-gray-200 hover:border-gray-400")
              }
            >
              {monthLabel(m)}
            </Link>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="flex items-center justify-between text-sm font-semibold">
          <span>{checklist.doneCount} of {checklist.total} steps done</span>
          <span>{pct}%</span>
        </div>
        <div className="mt-2 h-2 rounded-full bg-gray-100 overflow-hidden">
          <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
        </div>
        {checklist.next && (
          <Link href={checklist.next.href} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#F59E0B] px-4 py-2 text-sm font-bold text-[#260D29] hover:bg-[#FBBF24]">
            Next: {checklist.next.title} <ArrowRight className="w-4 h-4" />
          </Link>
        )}
      </div>

      <ol className="space-y-2.5">
        {checklist.steps.map((s, idx) => {
          const { Icon, cls } = ICON[s.status];
          return (
            <li key={s.key} className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-4">
              <Icon className={"w-6 h-6 shrink-0 " + cls} />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-sm">{idx + 1}. {s.title}</div>
                <p className="text-sm text-gray-600 mt-0.5">{s.detail}</p>
              </div>
              {s.status !== "locked" && (
                <Link href={s.href} className="shrink-0 rounded-lg border border-gray-300 px-3.5 py-1.5 text-xs font-semibold hover:bg-gray-50">
                  {s.cta}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </PulseHrShell>
  );
}
