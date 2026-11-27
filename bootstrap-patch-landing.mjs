import fs from "node:fs";
import path from "node:path";

const pkgPath = path.join(process.cwd(), "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
pkg.version = "0.6.1";
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n", "utf8");
console.log("✔ Updated package.json to v0.6.1");

const files = {
  "src/middleware.ts": `import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/server/modules/auth/session";

const PUBLIC_PATHS = ["/", "/login", "/api/auth/login", "/api/health"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/")) ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  // Biometric webhook devices authenticate via device API key
  if (pathname.startsWith("/api/biometric/webhook")) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { ok: false, error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
`,

  "src/components/Navbar.tsx": `"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, ShieldCheck } from "lucide-react";

interface NavbarProps {
  fullName: string;
  role: string;
  orgName: string;
}

export function Navbar({ fullName, role, orgName }: NavbarProps) {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="bg-brand-plum text-white border-b border-white/10">
      <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="h-9 w-9 rounded-lg bg-brand-amber text-brand-plum font-extrabold flex items-center justify-center shrink-0"
          >
            PH
          </Link>
          <div>
            <div className="font-bold tracking-tight flex items-center gap-2">
              <Link href="/" className="hover:underline">
                PulseHr
              </Link>
              <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-white/10 text-brand-amber">
                {orgName}
              </span>
            </div>
            <p className="text-xs text-white/70">Custom Shifts • Biometric Attendance • Ethiopian Payroll</p>
          </div>
        </div>

        <nav className="hidden md:flex items-center gap-5 text-xs font-medium text-white/80">
          <Link href="/workspace" className="hover:text-white transition">
            Workspace
          </Link>
          <Link href="/attendance" className="hover:text-white transition">
            Attendance & OT
          </Link>
          <Link href="/payroll" className="hover:text-white transition">
            Payroll
          </Link>
        </nav>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-sm font-medium">{fullName}</div>
            <div className="text-[11px] text-brand-amber flex items-center justify-end gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              {role.replace("_", " ")}
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </header>
  );
}
`,

  "src/app/api/auth/login/route.ts": `import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/server/modules/auth/session";
import { UnauthorizedError } from "@/server/shared/errors";
import { handleApiError } from "@/server/shared/http";

const loginSchema = z.object({
  email: z.string().email("Enter a valid work email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password } = loginSchema.parse(body);

    const employee = await prisma.employee.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!employee || !employee.passwordHash) {
      throw new UnauthorizedError("Invalid email or password");
    }

    if (employee.status === "TERMINATED" || employee.status === "SUSPENDED") {
      throw new UnauthorizedError("Your account is inactive. Contact HR.");
    }

    const isValid = await bcrypt.compare(password, employee.passwordHash);
    if (!isValid) {
      throw new UnauthorizedError("Invalid email or password");
    }

    const token = await signSessionToken({
      userId: employee.id,
      organizationId: employee.organizationId,
      branchId: employee.branchId,
      departmentId: employee.departmentId,
      role: employee.role,
      email: employee.email,
      fullName: \`\${employee.firstName} \${employee.lastName}\`,
    });

    const response = NextResponse.json({
      ok: true,
      data: {
        userId: employee.id,
        fullName: \`\${employee.firstName} \${employee.lastName}\`,
        role: employee.role,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
`,

  "src/app/login/page.tsx": `"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Mail, ArrowRight, ArrowLeft } from "lucide-react";

const DEMO_ACCOUNTS = [
  { label: "Super Admin (GM)", email: "selam.tadesse@habeshatable.et", role: "Full Access & Payroll" },
  { label: "Dept Manager (Head Chef)", email: "dawit.bekele@habeshatable.et", role: "Kitchen Roster & Attendance" },
  { label: "Employee (Shift Captain)", email: "hanna.mekonnen@habeshatable.et", role: "Self-Service & Own Payslip" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("selam.tadesse@habeshatable.et");
  const [password, setPassword] = useState("Pass1234!");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json?.error?.message || "Login failed");
        setLoading(false);
        return;
      }
      router.push("/workspace");
      router.refresh();
    } catch {
      setError("Network error while signing in");
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 bg-brand-canvas">
      <div className="w-full max-w-md mb-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-plum hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to PulseHr Overview
        </Link>
      </div>

      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
        <div className="bg-brand-plum p-6 text-white">
          <span className="text-xs font-semibold uppercase tracking-wider text-brand-amber">
            PulseHr • Role-Based Access Control
          </span>
          <h1 className="text-2xl font-bold mt-1">Sign in to PulseHr</h1>
          <p className="text-xs text-white/75 mt-1">
            Workforce, Custom Shifts & Ethiopian Payroll Portal
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Work Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-plum"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-plum"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-brand-plum hover:bg-brand-plumHover text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign In"}
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="pt-4 border-t border-gray-100">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-2">
              Quick-Fill Seeded Demo Roles (Password: Pass1234!)
            </p>
            <div className="space-y-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword("Pass1234!");
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg border border-gray-200 hover:border-brand-amber hover:bg-amber-50/40 transition flex items-center justify-between"
                >
                  <div>
                    <div className="text-xs font-semibold text-gray-800">{acc.label}</div>
                    <div className="text-[11px] text-gray-500">{acc.email}</div>
                  </div>
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                    {acc.role}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}
`,

  "src/app/workspace/page.tsx": `import Link from "next/link";
import { redirect } from "next/navigation";
import { Fingerprint, Wallet } from "lucide-react";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { canViewCompensation } from "@/server/modules/auth/rbac";
import { Navbar } from "@/components/Navbar";
import { WorkforceManager } from "@/components/WorkforceManager";

export const dynamic = "force-dynamic";

export default async function WorkspacePage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const [org, branches, departments, shifts, employees] = await Promise.all([
    prisma.organization.findUnique({ where: { id: session.organizationId } }),
    prisma.branch.findMany({
      where: { organizationId: session.organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.department.findMany({
      where: { organizationId: session.organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.shiftTemplate.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { createdAt: "asc" },
    }),
    prisma.employee.findMany({
      where: { organizationId: session.organizationId },
      include: {
        department: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
        weeklySchedules: {
          include: { shiftTemplate: { select: { id: true, name: true } } },
        },
      },
      orderBy: { employeeCode: "asc" },
    }),
  ]);

  const serializedEmployees = employees.map((emp) => ({
    id: emp.id,
    employeeCode: emp.employeeCode,
    biometricUserId: emp.biometricUserId,
    firstName: emp.firstName,
    lastName: emp.lastName,
    jobTitle: emp.jobTitle,
    role: emp.role,
    baseSalaryEtb: canViewCompensation(session, emp.id) ? emp.baseSalaryEtb : null,
    department: emp.department,
    branch: emp.branch,
    weeklySchedules: emp.weeklySchedules.map((s) => ({
      dayOfWeek: s.dayOfWeek,
      isWeeklyRestDay: s.isWeeklyRestDay,
      shiftTemplateId: s.shiftTemplateId,
      shiftTemplate: s.shiftTemplate,
    })),
  }));

  return (
    <div className="min-h-screen bg-brand-canvas">
      <Navbar
        fullName={session.fullName}
        role={session.role}
        orgName={org?.name ?? "Organization"}
      />

      <main className="p-8 max-w-6xl mx-auto space-y-6">
        <div className="bg-white border border-gray-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-brand-plum">
              PulseHr Workspace • Custom Shifts, Attendance & Ethiopian Payroll
            </span>
            <h1 className="text-xl font-bold text-gray-900 mt-1">
              Welcome back, {session.fullName}
            </h1>
            <p className="text-sm text-gray-600">
              Industry Profile: <span className="font-medium">{org?.industry}</span> • Timezone: {org?.timezone}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/attendance"
              className="px-4 py-2 rounded-lg border border-gray-300 hover:bg-gray-50 text-gray-800 text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <Fingerprint className="w-4 h-4 text-brand-plum" />
              Attendance & OT
            </Link>
            <Link
              href="/payroll"
              className="px-4 py-2 rounded-lg bg-brand-plum hover:bg-brand-plumHover text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <Wallet className="w-4 h-4 text-brand-amber" />
              Ethiopian Payroll
            </Link>
          </div>
        </div>

        <WorkforceManager
          role={session.role}
          branches={branches}
          departments={departments}
          initialShifts={shifts}
          initialEmployees={serializedEmployees}
        />
      </main>
    </div>
  );
}
`,

  "src/app/page.tsx": `import Link from "next/link";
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
`,
};

for (const [relPath, content] of Object.entries(files)) {
  const fullPath = path.join(process.cwd(), relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, "utf8");
  console.log(`✔ Wrote ${relPath}`);
}

console.log("\n✅ PulseHr landing page patch applied!");
