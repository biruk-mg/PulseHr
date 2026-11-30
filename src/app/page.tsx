import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  BedDouble,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  FileText,
  Fingerprint,
  Flower2,
  Network,
  Store,
  Utensils,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { getCurrentSession } from "@/server/modules/auth/session";
import { CountUp } from "@/components/landing/CountUp";

export const dynamic = "force-dynamic";

type Capability = {
  icon: LucideIcon;
  tone: "plum" | "amber";
  title: string;
  body: string;
  tag: string;
};

const CAPABILITIES: Capability[] = [
  {
    icon: Fingerprint,
    tone: "plum",
    title: "1. Biometric Attendance",
    body: "Fingerprint punches arrive through a secure per-device API and turn into daily attendance automatically. Grace periods, late minutes and missing-punch flags are built in, with no spreadsheet entry.",
    tag: "Per-device keys",
  },
  {
    icon: CalendarDays,
    tone: "amber",
    title: "2. Shifts & Rostering",
    body: "Custom shifts for how you really work: Saturday 8:00 AM – 12:00 PM half-days, split shifts and overnight shifts, with a weekly schedule and rest day for every employee.",
    tag: "Half-days, split & overnight",
  },
  {
    icon: Banknote,
    tone: "plum",
    title: "3. Ethiopian ETB Payroll",
    body: "Progressive income tax (0%–35%), 7% employee and 11% employer pension, transport allowance rules, late and absent deductions and service charge, all calculated from the attendance records.",
    tag: "Finalize & lock each month",
  },
  {
    icon: Network,
    tone: "amber",
    title: "4. Multi-Branch Control",
    body: "Run several branches or companies from one account, each with its own staff, shifts and payroll, and give owners, HR, managers and employees the access their role needs.",
    tag: "Multi-tenant & role-based",
  },
];

const OLD_WAY = [
  "Exporting biometric logs to USB sticks and manually cleaning raw CSV files every Monday morning.",
  "Matching punches to shifts and rest days by hand to find who was late or absent.",
  "Manually splitting 7% and 11% pension dues while working out progressive income tax by hand.",
  "Risking tax mistakes and staff disputes because of rounding errors and missed late or absent days.",
];

const NEW_WAY: { title: string; body: string }[] = [
  {
    title: "Cloud sync",
    body: "Fingerprint punches flow into shift records through the device API, with no USB sticks.",
  },
  {
    title: "Late and absent, worked out",
    body: "Each punch is compared with the person's shift and rest day, so late minutes and absences are counted for you.",
  },
  {
    title: "Pension and tax in one run",
    body: "7% employee and 11% employer pension and progressive income tax are calculated together.",
  },
  {
    title: "Lock the month",
    body: "Finalize payroll so attendance and payslips cannot change by accident, then print payslips.",
  },
];

const STEPS = [
  {
    n: "01",
    title: "Connect devices & roster",
    body: "Register your fingerprint devices, set up shifts including half-days and split shifts, and add your team.",
  },
  {
    n: "02",
    title: "Attendance builds itself",
    body: "Present, late, absent and rest days are worked out from the punches, and anything odd, like a missing check-out, is flagged for review.",
  },
  {
    n: "03",
    title: "Review, lock & print",
    body: "Check net pay, progressive tax and pensions, finalize the month, and print payslips for your team.",
  },
];

const BUILT_FOR: { icon: LucideIcon; label: string }[] = [
  { icon: Utensils, label: "Restaurants & cafés" },
  { icon: Store, label: "Supermarkets & retail" },
  { icon: Flower2, label: "Spas & salons" },
  { icon: BedDouble, label: "Hotels" },
  { icon: Building2, label: "Offices" },
];

const TONES = {
  plum: {
    box: "from-purple-100/80 via-purple-50 to-white text-lp-plum border-purple-100/50",
    bar: "group-hover:via-[#4a154b]/80",
  },
  amber: {
    box: "from-amber-100/80 via-amber-50 to-white text-lp-amber border-amber-100/60",
    bar: "group-hover:via-lp-amber/80",
  },
} as const;

export default async function HomePage() {
  const session = await getCurrentSession();
  const primaryHref = session ? "/workspace" : "/login";
  const primaryLabel = session ? "Open workspace" : "Sign in";

  return (
    <div
      className="min-h-screen bg-[#FAFAFC] text-gray-900 selection:bg-lp-amber-soft selection:text-lp-plum"
      style={{ fontFamily: "'Hanken Grotesk', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif" }}
    >
      {/* Font is optional: if it cannot load, the system font above is used. */}
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@300..900&display=swap"
      />

      {/* ============================ NAVIGATION ============================ */}
      <header className="sticky top-0 z-50 w-full bg-white/85 backdrop-blur-md border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <img
              alt="PulseHr logo"
              className="h-8 w-auto object-contain transition-transform group-hover:scale-105"
              src="/logo.png"
            />
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold tracking-tight text-lp-plum">PulseHr</span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium tracking-wide bg-purple-50 text-lp-plum-muted border border-purple-100/60">
                Ethiopia
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-9 text-sm font-medium text-gray-600">
            <a className="hover:text-lp-plum transition-colors" href="#capabilities">
              Product
            </a>
            <a className="hover:text-lp-plum transition-colors" href="#comparison">
              Why PulseHr
            </a>
            <a className="hover:text-lp-plum transition-colors" href="#how-it-works">
              How it works
            </a>
          </nav>

          <Link
            href={primaryHref}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-lp-amber hover:bg-amber-600 text-white text-sm font-semibold shadow-sm hover:shadow transition-all duration-200 active:scale-[0.98]"
          >
            <span>{primaryLabel}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </header>

      <main className="w-full">
        {/* =============================== HERO =============================== */}
        <section className="relative pt-12 pb-20 md:pt-20 md:pb-28 overflow-hidden bg-gradient-to-b from-white via-[#FAFAFC] to-[#F8F7FA]">
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[550px] bg-[radial-gradient(ellipse_at_center,rgba(74,21,75,0.12)_0%,rgba(38,13,41,0.06)_45%,rgba(217,119,6,0.05)_70%,transparent_100%)] blur-3xl pointer-events-none -z-10" />

          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-3xl mx-auto text-center space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-gray-200/80 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-lp-amber" />
                <span className="text-xs font-semibold tracking-wide uppercase text-gray-700">
                  Workforce platform for Ethiopian businesses
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-lp-plum tracking-tight leading-[1.12]">
                <span className="bg-gradient-to-r from-[#260d29] via-[#581c60] to-[#260d29] bg-clip-text text-transparent">
                  Workforce &amp; Ethiopian payroll,
                </span>{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-lp-amber to-amber-700">
                  simplified.
                </span>
              </h1>

              <p className="text-lg md:text-xl text-gray-600 font-normal leading-relaxed max-w-2xl mx-auto">
                Say goodbye to messy spreadsheets. Bring fingerprint check-ins, custom shifts and ETB payroll
                into one place, so attendance turns into correct payslips in minutes.
              </p>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  href={primaryHref}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-lp-plum hover:bg-lp-plum-deep text-white text-sm font-semibold shadow-sm hover:shadow transition-all active:scale-[0.98]"
                >
                  <span>{primaryLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#how-it-works"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white hover:bg-purple-50/40 text-lp-plum text-sm font-semibold border border-gray-200 shadow-sm transition-all"
                >
                  See how it works
                </a>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-gray-500 pt-1">
                <div className="flex items-center gap-1.5">
                  <BadgeCheck className="w-4 h-4 text-lp-amber" />
                  <span>Built for Ethiopian tax and pension rules</span>
                </div>
                <span className="hidden sm:inline">•</span>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Made in Addis Ababa</span>
                </div>
              </div>
            </div>

            {/* ------------------------- Workspace preview (sample data) ------------------------- */}
            <div className="mt-14 max-w-5xl mx-auto">
              <div className="relative rounded-2xl bg-white p-3 md:p-5 border border-purple-100/80 shadow-[0_25px_60px_-15px_rgba(38,13,41,0.12),0_0_0_1px_rgba(74,21,75,0.06)] overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#4a154b]/50 to-transparent pointer-events-none" />

                <div className="flex items-center justify-between pb-4 mb-4 border-b border-gray-100">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-rose-400/80" />
                    <span className="w-3 h-3 rounded-full bg-amber-400/80" />
                    <span className="w-3 h-3 rounded-full bg-emerald-400/80" />
                    <span className="ml-2 text-xs font-semibold text-gray-400">command-center</span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-semibold">
                    Sample data
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  <div className="md:col-span-7 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-lp-plum">Shifts &amp; Check-ins</h4>
                      <span className="text-xs text-gray-500 font-medium">Example branches</span>
                    </div>

                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-gray-50/80 border border-gray-100/90 hover:bg-white hover:border-purple-200 transition-all">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-purple-100 to-purple-50 text-lp-plum flex items-center justify-center font-bold text-xs">
                          HQ
                        </div>
                        <div>
                          <div className="text-xs font-bold text-gray-900">Morning Office &amp; HR Block</div>
                          <div className="text-[11px] text-gray-500">
                            8:00 AM – 12:00 PM • <CountUp target={42} suffix=" clocked in" duration={1400} />
                          </div>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100/70 text-emerald-800 text-[11px] font-semibold">
                        <CountUp target={100} suffix="% on time" duration={1500} />
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-gray-50/80 border border-gray-100/90 hover:bg-white hover:border-amber-200 transition-all">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-amber-50 text-lp-amber flex items-center justify-center font-bold text-xs">
                          RT
                        </div>
                        <div>
                          <div className="text-xs font-bold text-gray-900">Retail Shift A</div>
                          <div className="text-[11px] text-gray-500">9:00 AM – 6:00 PM • Fingerprint terminal</div>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-amber-50 text-lp-amber text-[11px] font-semibold border border-amber-100">
                        <CountUp target={118} suffix=" clocked in" duration={1600} />
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-gray-50/80 border border-gray-100/90 hover:bg-white hover:border-gray-200 transition-all">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-xs">
                          HS
                        </div>
                        <div>
                          <div className="text-xs font-bold text-gray-900">Hospitality Pool</div>
                          <div className="text-[11px] text-gray-500">Staggered rest rotation • Service charge on</div>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-600 text-[11px] font-medium">
                        <CountUp target={14} suffix=" on rest day" duration={1300} />
                      </span>
                    </div>
                  </div>

                  <div className="md:col-span-5 flex flex-col justify-between p-4 rounded-xl bg-gradient-to-br from-purple-50/70 via-white to-amber-50/40 border border-purple-100/90 shadow-sm">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-lp-plum tracking-wide uppercase">Meskerem payroll run</span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          Finalized
                        </span>
                      </div>
                      <div className="pt-1">
                        <div className="text-[11px] text-gray-500 font-medium">Total net pay</div>
                        <div className="text-2xl font-black text-lp-plum tracking-tight">
                          <CountUp target={3037610} prefix="ETB " comma duration={2200} />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100 text-xs">
                        <div>
                          <div className="text-[10px] text-gray-500">Income tax (0%–35%)</div>
                          <div className="font-bold text-gray-800">
                            <CountUp target={915200} prefix="ETB " comma duration={1900} />
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-gray-500">Pension (7% + 11%)</div>
                          <div className="font-bold text-gray-800">
                            <CountUp target={867690} prefix="ETB " comma duration={1900} />
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="pt-4 flex items-center justify-between text-[11px] text-gray-600 border-t border-purple-100/60 mt-3">
                      <div className="flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-lp-amber" />
                        <span className="font-medium">Printable payslips</span>
                      </div>
                      <span className="font-bold text-lp-plum">Save as PDF</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================== BUILT FOR ============================== */}
        <section className="w-full py-10 bg-white border-y border-gray-100">
          <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-6">
            <span className="text-xs font-semibold tracking-wider uppercase text-gray-500">
              Built for service businesses in Addis Ababa:
            </span>
            <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 md:gap-x-10 font-semibold text-gray-700">
              {BUILT_FOR.map(({ icon: Icon, label }) => (
                <div key={label} className="flex items-center gap-2">
                  <Icon className="w-5 h-5 text-lp-amber" />
                  <span className="text-sm">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============================== CAPABILITIES ============================== */}
        <section className="py-20 md:py-28 bg-[#FAFAFC]" id="capabilities">
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mx-auto text-center space-y-3 mb-16">
              <span className="text-xs font-bold uppercase tracking-wider text-lp-amber">Core capabilities</span>
              <h2 className="text-3xl md:text-4xl font-extrabold text-lp-plum tracking-tight">
                Built for how Ethiopian businesses actually operate
              </h2>
              <p className="text-base text-gray-600">
                No bloated workflows. Just the tools you need for Addis Ababa shifts, fingerprint attendance and
                Ethiopian payroll rules.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
              {CAPABILITIES.map(({ icon: Icon, tone, title, body, tag }) => (
                <div
                  key={title}
                  className="group relative p-8 rounded-2xl bg-white border border-gray-100 hover:border-purple-200/90 shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden"
                >
                  <div
                    className={`absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#4a154b]/30 to-transparent transition-all duration-300 ${TONES[tone].bar}`}
                  />
                  <div
                    className={`w-12 h-12 rounded-xl bg-gradient-to-br border flex items-center justify-center mb-6 group-hover:scale-110 transition-transform ${TONES[tone].box}`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-bold text-lp-plum mb-2">{title}</h3>
                  <p className="text-sm text-gray-600 leading-relaxed mb-6">{body}</p>
                  <div className="flex items-center gap-2 text-xs font-bold text-lp-amber uppercase tracking-wider">
                    <span>{tag}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============================== OLD WAY vs PULSEHR ============================== */}
        <section className="py-20 md:py-24 bg-white border-t border-gray-100" id="comparison">
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mx-auto text-center space-y-3 mb-16">
              <span className="text-xs font-bold uppercase tracking-wider text-lp-amber">Less manual work</span>
              <h2 className="text-3xl md:text-4xl font-extrabold text-lp-plum tracking-tight">
                Stop losing hours to spreadsheet chaos
              </h2>
              <p className="text-base text-gray-600">
                See how PulseHr changes the most error-prone tasks for Ethiopian HR and finance teams.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
              <div className="p-8 rounded-2xl bg-gray-50 border border-gray-200/80 space-y-5 transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-xl">
                <div className="flex items-center justify-between pb-3 border-b border-gray-200">
                  <div className="flex items-center gap-2">
                    <XCircle className="w-5 h-5 text-rose-500" />
                    <span className="font-bold text-sm text-gray-800">The old way</span>
                  </div>
                  <span className="text-xs text-gray-500 font-medium">Spreadsheets &amp; USB sticks</span>
                </div>
                <ul className="space-y-2 text-sm text-gray-600">
                  {OLD_WAY.map((line) => (
                    <li
                      key={line}
                      className="group flex items-start gap-3 p-2.5 -mx-2.5 rounded-lg transition-all duration-200 cursor-default hover:bg-rose-500/[0.04]"
                    >
                      <X className="w-[18px] h-[18px] text-rose-500 shrink-0 mt-0.5 group-hover:scale-110 transition-transform duration-200" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-8 rounded-2xl bg-gradient-to-br from-purple-50/40 via-white to-amber-50/20 border-2 border-lp-amber/40 shadow-sm space-y-5 transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-xl hover:border-amber-400 hover:shadow-amber-500/10">
                <div className="flex items-center justify-between pb-3 border-b border-purple-100">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span className="font-bold text-sm text-lp-plum">With PulseHr</span>
                  </div>
                  <span className="lp-shimmer px-2.5 py-0.5 rounded-full bg-amber-100 text-lp-amber text-xs font-bold">
                    Automated
                  </span>
                </div>
                <ul className="space-y-2 text-sm text-gray-800">
                  {NEW_WAY.map(({ title, body }) => (
                    <li
                      key={title}
                      className="group flex items-start gap-3 p-2.5 -mx-2.5 rounded-lg transition-all duration-200 cursor-default hover:bg-amber-500/[0.05]"
                    >
                      <Check className="w-[18px] h-[18px] text-emerald-600 shrink-0 mt-0.5 group-hover:scale-110 transition-transform duration-200" />
                      <span>
                        <strong>{title}:</strong> {body}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ============================== 3 STEPS ============================== */}
        <section className="py-20 md:py-24 bg-[#FAFAFC] border-t border-gray-100" id="how-it-works">
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mx-auto text-center space-y-3 mb-16">
              <span className="text-xs font-bold uppercase tracking-wider text-lp-amber">Simple workflow</span>
              <h2 className="text-3xl md:text-4xl font-extrabold text-lp-plum tracking-tight">
                From fingerprint to payslip in three steps
              </h2>
              <p className="text-base text-gray-600">
                A short setup for restaurants, supermarkets, spas and offices with several branches.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {STEPS.map(({ n, title, body }) => (
                <div
                  key={n}
                  className="relative p-8 rounded-2xl bg-white border border-gray-100 shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="text-3xl font-black text-lp-amber/80 mb-4 inline-block [text-shadow:0_0_20px_rgba(217,119,6,0.28)]">
                    {n}
                  </div>
                  <h3 className="text-lg font-bold text-lp-plum mb-2">{title}</h3>
                  <p className="text-sm text-gray-600 leading-relaxed">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============================== CLOSING CTA ============================== */}
        <section className="py-16 md:py-24 bg-white border-t border-gray-100">
          <div className="max-w-5xl mx-auto px-6">
            <div className="relative rounded-3xl bg-gradient-to-br from-purple-100/40 via-white to-amber-50/40 p-10 md:p-16 border border-purple-200/70 text-center space-y-6 shadow-[0_20px_50px_rgba(38,13,41,0.08)] overflow-hidden">
              <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[550px] h-[250px] bg-[radial-gradient(ellipse_at_center,rgba(74,21,75,0.12)_0%,rgba(217,119,6,0.06)_50%,transparent_100%)] blur-2xl pointer-events-none" />

              <div className="w-14 h-14 mx-auto rounded-2xl bg-white shadow-sm border border-purple-100 flex items-center justify-center p-2.5 relative z-10">
                <img alt="PulseHr emblem" className="w-full h-full object-contain" src="/logo.png" />
              </div>

              <div className="max-w-xl mx-auto space-y-3 relative z-10">
                <h2 className="text-3xl md:text-4xl font-extrabold text-lp-plum tracking-tight">
                  Ready to simplify your workforce?
                </h2>
                <p className="text-base text-gray-600">
                  Move from chaotic spreadsheets to one system built for Ethiopian attendance and payroll.
                </p>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3 relative z-10">
                <Link
                  href={primaryHref}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-lp-amber hover:bg-amber-600 text-white text-sm font-semibold shadow-sm hover:shadow transition-all active:scale-[0.98]"
                >
                  <span>{primaryLabel}</span>
                  <ArrowRight className="w-[18px] h-[18px]" />
                </Link>
                <a
                  href="#how-it-works"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-white hover:bg-purple-50/40 text-lp-plum text-sm font-semibold border border-purple-100 shadow-sm transition-all"
                >
                  How it works
                </a>
              </div>

              <div className="pt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-gray-500 relative z-10">
                {["Multi-branch isolation", "Built around Proclamation 1156/2019", "Printable payslips"].map((item) => (
                  <span key={item} className="inline-flex items-center gap-1.5 font-medium">
                    <Check className="w-4 h-4 text-emerald-600" /> {item}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ============================== FOOTER ============================== */}
        <footer className="w-full bg-white border-t border-gray-100 py-12 md:py-16 text-gray-600 text-sm">
          <div className="max-w-7xl mx-auto px-6 space-y-12">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              <div className="lg:col-span-2 space-y-4">
                <div className="flex items-center gap-3">
                  <img alt="PulseHr logo" className="h-7 w-auto object-contain" src="/logo.png" />
                  <span className="text-lg font-bold text-lp-plum">PulseHr</span>
                </div>
                <p className="text-xs text-gray-500 leading-relaxed max-w-sm">
                  Workforce management and Ethiopian ETB payroll for restaurants, supermarkets, spas and offices.
                </p>
              </div>

              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-lp-plum">Product</div>
                <ul className="space-y-2 text-xs text-gray-500">
                  <li>
                    <a className="hover:text-lp-plum transition-colors" href="#capabilities">
                      Capabilities
                    </a>
                  </li>
                  <li>
                    <a className="hover:text-lp-plum transition-colors" href="#comparison">
                      Why PulseHr
                    </a>
                  </li>
                  <li>
                    <a className="hover:text-lp-plum transition-colors" href="#how-it-works">
                      How it works
                    </a>
                  </li>
                </ul>
              </div>

              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-lp-plum">Account</div>
                <ul className="space-y-2 text-xs text-gray-500">
                  <li>
                    <Link className="hover:text-lp-plum transition-colors" href={primaryHref}>
                      {primaryLabel}
                    </Link>
                  </li>
                </ul>
              </div>
            </div>

            <div className="pt-8 border-t border-gray-100 text-xs text-gray-400">
              © {new Date().getFullYear()} PulseHr. Addis Ababa, Ethiopia.
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
