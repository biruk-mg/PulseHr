import fs from "node:fs";
import path from "node:path";

// 1. Update package.json with jose & bcryptjs
const pkgPath = path.join(process.cwd(), "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
pkg.version = "0.3.0";
pkg.dependencies = {
  ...pkg.dependencies,
  bcryptjs: "^3.0.2",
  jose: "^6.0.8",
};
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n", "utf8");
console.log("✔ Updated package.json (added jose & bcryptjs)");

const files = {
  "src/server/modules/auth/session.ts": `import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { SystemRole } from "@prisma/client";

export const SESSION_COOKIE_NAME = "ripplesync_session";

export interface SessionPayload {
  userId: string;
  organizationId: string;
  branchId: string | null;
  departmentId: string | null;
  role: SystemRole;
  email: string;
  fullName: string;
}

function getSecretKey() {
  const secret = process.env.APP_AUTH_SECRET || "dev-fallback-secret-change-in-production-32chars";
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export async function getCurrentSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}
`,

  "src/server/modules/auth/rbac.ts": `import type { SystemRole } from "@prisma/client";
import { ForbiddenError, UnauthorizedError } from "@/server/shared/errors";
import { getCurrentSession, type SessionPayload } from "./session";

const ROLE_WEIGHT: Record<SystemRole, number> = {
  SUPER_ADMIN: 100,
  HR_MANAGER: 80,
  BRANCH_MANAGER: 60,
  DEPARTMENT_MANAGER: 40,
  EMPLOYEE: 10,
};

export async function requireSession(): Promise<SessionPayload> {
  const session = await getCurrentSession();
  if (!session) {
    throw new UnauthorizedError("Please sign in to access this resource");
  }
  return session;
}

export async function requireMinRole(minRole: SystemRole): Promise<SessionPayload> {
  const session = await requireSession();
  if (ROLE_WEIGHT[session.role] < ROLE_WEIGHT[minRole]) {
    throw new ForbiddenError(\`Role \${session.role} cannot perform this action (requires \${minRole})\`);
  }
  return session;
}

export function canViewCompensation(session: SessionPayload, targetEmployeeId: string): boolean {
  if (session.role === "SUPER_ADMIN" || session.role === "HR_MANAGER") return true;
  return session.userId === targetEmployeeId;
}
`,

  "src/middleware.ts": `import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/server/modules/auth/session";

const PUBLIC_PATHS = ["/login", "/api/auth/login", "/api/health"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/")) ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  // Biometric webhook devices authenticate via device API key in Patch 05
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

  "src/app/api/auth/logout/route.ts": `import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/server/modules/auth/session";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
`,

  "src/app/api/auth/me/route.ts": `import { requireSession } from "@/server/modules/auth/rbac";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireSession();
    return ok(session);
  } catch (error) {
    return handleApiError(error);
  }
}
`,

  "src/components/Navbar.tsx": `"use client";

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
          <div className="h-9 w-9 rounded-lg bg-brand-amber text-brand-plum font-extrabold flex items-center justify-center">
            RS
          </div>
          <div>
            <div className="font-bold tracking-tight flex items-center gap-2">
              RippleSync HRIS
              <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-white/10 text-brand-amber">
                {orgName}
              </span>
            </div>
            <p className="text-xs text-white/70">Flexible Shifts • Biometric Attendance • Ethiopian Payroll</p>
          </div>
        </div>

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

  "src/app/login/page.tsx": `"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail, ArrowRight } from "lucide-react";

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
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error while signing in");
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-brand-canvas">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
        <div className="bg-brand-plum p-6 text-white">
          <span className="text-xs font-semibold uppercase tracking-wider text-brand-amber">
            Patch 03 • Role-Based Access Control
          </span>
          <h1 className="text-2xl font-bold mt-1">Sign in to RippleSync</h1>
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

  "src/app/page.tsx": `import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { canViewCompensation } from "@/server/modules/auth/rbac";
import { Navbar } from "@/components/Navbar";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const [org, employees] = await Promise.all([
    prisma.organization.findUnique({ where: { id: session.organizationId } }),
    prisma.employee.findMany({
      where: { organizationId: session.organizationId },
      include: {
        department: true,
        branch: true,
        weeklySchedules: { include: { shiftTemplate: true } },
      },
      orderBy: { employeeCode: "asc" },
    }),
  ]);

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
              Patch 03 Active • Signed Session & RBAC Enforced
            </span>
            <h1 className="text-xl font-bold text-gray-900 mt-1">
              Welcome back, {session.fullName}
            </h1>
            <p className="text-sm text-gray-600">
              Industry Profile: <span className="font-medium">{org?.industry}</span> • Timezone: {org?.timezone}
            </p>
          </div>
          <div className="text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-2 rounded-lg">
            Compensation visibility: <strong>{session.role === "SUPER_ADMIN" || session.role === "HR_MANAGER" ? "All Staff (Admin/HR)" : "Restricted (Own Salary Only)"}</strong>
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">Workforce & Custom Shift Profiles ({employees.length})</h2>
            <span className="text-xs text-gray-500">RBAC Protected Directory</span>
          </div>
          <div className="divide-y divide-gray-100">
            {employees.map((emp) => {
              const restDay = emp.weeklySchedules.find((s) => s.isWeeklyRestDay)?.dayOfWeek ?? "NONE";
              const primaryShift = emp.weeklySchedules.find((s) => s.shiftTemplate)?.shiftTemplate?.name ?? "Custom";
              const showPay = canViewCompensation(session, emp.id);

              return (
                <div key={emp.id} className="px-6 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-gray-900">
                      {emp.firstName} {emp.lastName}{" "}
                      <span className="text-xs font-normal text-gray-500">
                        ({emp.employeeCode} • Bio ID: {emp.biometricUserId})
                      </span>
                    </p>
                    <p className="text-sm text-gray-600">
                      {emp.jobTitle} • {emp.department?.name} • {emp.branch?.name}
                    </p>
                  </div>
                  <div className="text-right text-xs space-y-1">
                    <div className="font-medium text-brand-plum">{primaryShift}</div>
                    <div className="text-gray-500">
                      Rest Day: <span className="font-semibold text-gray-700">{restDay}</span> •{" "}
                      {showPay ? (
                        <span className="font-semibold text-gray-800">Base: ETB {emp.baseSalaryEtb.toLocaleString()}</span>
                      ) : (
                        <span className="italic text-gray-400">Salary Masked (RBAC)</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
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

// 2. Patch prisma/seed.ts to populate passwordHash ("Pass1234!") for demo accounts
const seedPath = path.join(process.cwd(), "prisma/seed.ts");
let seedContent = fs.readFileSync(seedPath, "utf8");
if (!seedContent.includes("bcryptjs")) {
  seedContent =
    `import bcrypt from "bcryptjs";\n` +
    seedContent.replace(
      `console.log("Seeding RippleSync HRIS (Addis Ababa Hospitality & Multi-Shift Demo)...");`,
      `console.log("Seeding RippleSync HRIS (Addis Ababa Hospitality & Multi-Shift Demo)...");\n  const defaultPasswordHash = await bcrypt.hash("Pass1234!", 10);`
    );
  seedContent = seedContent.replaceAll(`update: {},`, `update: { passwordHash: defaultPasswordHash },`);
  seedContent = seedContent.replaceAll(`role: SystemRole.SUPER_ADMIN,`, `role: SystemRole.SUPER_ADMIN,\n      passwordHash: defaultPasswordHash,`);
  seedContent = seedContent.replaceAll(`role: SystemRole.DEPARTMENT_MANAGER,`, `role: SystemRole.DEPARTMENT_MANAGER,\n      passwordHash: defaultPasswordHash,`);
  seedContent = seedContent.replaceAll(`role: SystemRole.EMPLOYEE,`, `role: SystemRole.EMPLOYEE,\n      passwordHash: defaultPasswordHash,`);
  fs.writeFileSync(seedPath, seedContent, "utf8");
  console.log("✔ Updated prisma/seed.ts with hashed demo passwords (Pass1234!)");
}

console.log("\n✅ Patch 03 files written!");
