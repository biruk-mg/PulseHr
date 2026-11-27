import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  Fingerprint,
  ShieldCheck,
  Utensils,
  Wallet,
  Building2,
  Hotel,
} from "lucide-react";
import { getCurrentSession } from "@/server/modules/auth/session";

export const dynamic = "force-dynamic";

const CAPABILITIES = [
  {
    icon: CalendarClock,
    title: "Custom & Split Shift Rosters",
    description:
      "Design per-employee weekly schedules with split lunch/dinner windows, overnight blocks, and staggered rest days across the week.",
  },
  {
    icon: Fingerprint,
    title: "Biometric Punch & Overtime Engine",
    description:
      "Ingest ZKTeco punch logs and calculate standard, night, rest-day, and holiday overtime multipliers automatically.",
  },
  {
    icon: Wallet,
    title: "Localized ETB Payroll & Service Charge",
    description:
      "Run monthly payroll with progressive income tax, employee/employer pension splits, overtime payouts, and point-based service charge pools.",
  },
  {
    icon: ShieldCheck,
    title: "Role-Based Access Control",
    description:
      "Protect compensation data and operational controls with signed session cookies and granular roles from Super Admin to Employee.",
  },
];

const INDUSTRIES = [
  {
    icon: Utensils,
    name: "Restaurants & Cafés",
    detail: "Split kitchen and floor shifts, rotating weekday rest days, and service charge point distribution.",
  },
  {
    icon: Hotel,
    name: "Hotels & Hospitality",
    detail: "24/7 coverage, overnight night-window tracking, multi-branch rosters, and biometric terminal sync.",
  },
  {
    icon: Building2,
    name: "Offices & Multi-Branch Teams",
    detail: "Standardized schedules, department rosters, role-scoped visibility, and structured monthly pay runs.",
  },
];

export default async function LandingPage() {
  const session = await getCurrentSession();

  return (
    <div className="min-h-screen bg-brand-canvas text-gray-900 flex flex-col">
      {/* Top Bar */}
      <header className="bg-brand-plum text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-brand-amber text-brand-plum font-extrabold flex items-center justify-center">
              PH
            </div>
            <div>
              <span className="font-bold text-base tracking-tight">PulseHr</span>
              <p className="text-[11px] text-white/70">Workforce, Shifts & Payroll Platform</p>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            {session ? (
              <Link
                href="/workspace"
                className="px-4 py-2 rounded-lg bg-brand-amber text-brand-plum hover:opacity-95 text-xs font-bold inline-flex items-center gap-1.5 transition"
              >
                Open Workspace
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white/90 hover:text-white transition"
                >
                  Sign In
                </Link>
                <Link
                  href="/login"
                  className="px-4 py-2 rounded-lg bg-brand-amber text-brand-plum hover:opacity-95 text-xs font-bold inline-flex items-center gap-1.5 transition"
                >
                  Launch Demo
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-brand-plum text-white pt-14 pb-20 px-6 border-b border-brand-plum/20">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-block text-xs font-semibold uppercase tracking-wider px-3 py-1 rounded-full bg-white/10 text-brand-amber">
              Built for Restaurants, Hotels & Growing Offices
            </span>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Modern workforce operations and payroll without spreadsheet chaos.
            </h1>
            <p className="text-base text-white/80 max-w-2xl leading-relaxed">
              PulseHr brings custom shift templates, staggered rest days, ZKTeco biometric attendance,
              overtime rules, and ETB payroll with tax, pension, and hospitality service charges into one unified workspace.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Link
                href={session ? "/workspace" : "/login"}
                className="px-5 py-3 rounded-xl bg-brand-amber text-brand-plum hover:opacity-95 text-sm font-bold inline-flex items-center gap-2 transition"
              >
                {session ? "Go to Workspace" : "Sign In to Workspace"}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#capabilities"
                className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold transition"
              >
                Explore Features
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white text-gray-900 rounded-2xl p-6 shadow-xl border border-white/10 space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-plum">
                  Operational Snapshot
                </span>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Live Modular Stack
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-gray-900">Split & Overnight Shifts</div>
                    <div className="text-gray-500">Staggered rest days per employee</div>
                  </div>
                  <span className="font-mono font-bold text-brand-plum">7-Day Roster</span>
                </div>

                <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-gray-900">Overtime Multipliers</div>
                    <div className="text-gray-500">Day, Night (22:00–06:00), Rest & Holiday</div>
                  </div>
                  <span className="font-mono font-bold text-amber-800">1.5x–2.5x</span>
                </div>

                <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-gray-900">Payroll & Deductions</div>
                    <div className="text-gray-500">Progressive tax, pension & service charge</div>
                  </div>
                  <span className="font-mono font-bold text-emerald-700">ETB Ready</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section id="capabilities" className="py-16 px-6 max-w-6xl mx-auto w-full space-y-8">
        <div className="max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-wider text-brand-plum">
            Core Platform
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mt-1">
            Everything needed from shift clock-in to net pay
          </h2>
          <p className="text-sm text-gray-600 mt-2">
            Designed as a lean, modular monolith that keeps scheduling, biometric attendance, and payroll tightly connected.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.title}
                className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs space-y-3"
              >
                <div className="h-10 w-10 rounded-xl bg-brand-plum/10 text-brand-plum flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-gray-900 text-base">{cap.title}</h3>
                <p className="text-sm text-gray-600 leading-relaxed">{cap.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Industry Fit */}
      <section className="py-12 px-6 max-w-6xl mx-auto w-full space-y-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-brand-plum">
            Multi-Industry Fit
          </span>
          <h2 className="text-2xl font-bold text-gray-900 mt-1">
            Tailored for teams with real-world schedules
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {INDUSTRIES.map((ind) => {
            const Icon = ind.icon;
            return (
              <div
                key={ind.name}
                className="bg-white border border-gray-200 rounded-2xl p-6 space-y-2.5"
              >
                <div className="flex items-center gap-2.5 text-brand-plum font-bold text-sm">
                  <Icon className="w-4 h-4" />
                  {ind.name}
                </div>
                <p className="text-xs text-gray-600 leading-relaxed">{ind.detail}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto bg-white border-t border-gray-200 py-6 px-6">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-gray-500">
          <div>
            <span className="font-bold text-gray-800">PulseHr</span> • Multi-Industry HRMS
          </div>
          <div className="flex items-center gap-5">
            <Link href="/login" className="hover:text-brand-plum font-medium">
              Sign In
            </Link>
            <Link href="/workspace" className="hover:text-brand-plum font-medium">
              Workspace
            </Link>
            <Link href="/attendance" className="hover:text-brand-plum font-medium">
              Attendance
            </Link>
            <Link href="/payroll" className="hover:text-brand-plum font-medium">
              Payroll
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
