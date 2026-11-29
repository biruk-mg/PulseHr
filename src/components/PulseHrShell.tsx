"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutGrid,
  Users,
  Fingerprint,
  Wallet,
  ShieldCheck,
  BarChart3,
  Building2,
  Search,
  Plus,
  LogOut,
  Zap,
  Cpu,
  CalendarDays,
} from "lucide-react";

interface PulseHrShellProps {
  fullName: string;
  role: string;
  orgName: string;
  headcount: number;
  attendanceCount: number;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onQuickAddEmployee?: () => void;
  onQuickPunch?: () => void;
  children: React.ReactNode;
}

export function PulseHrShell({
  fullName,
  role,
  orgName,
  headcount,
  attendanceCount,
  searchQuery = "",
  onSearchChange,
  onQuickAddEmployee,
  onQuickPunch,
  children,
}: PulseHrShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const initials = fullName
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const isHr = role === "SUPER_ADMIN" || role === "HR_MANAGER";
  const isManager = isHr || role === "BRANCH_MANAGER" || role === "DEPARTMENT_MANAGER";

  type NavItem = { label: string; href: string; icon: typeof LayoutGrid; badge?: string | null };
  const item = (label: string, href: string, icon: NavItem["icon"], badge?: string | null): NavItem => ({
    label,
    href,
    icon,
    badge,
  });
  const isActive = (href: string) => (href === "/workspace" ? pathname === href : pathname.startsWith(href));

  const groups: { title: string; items: NavItem[] }[] = isManager
    ? [
        {
          title: "Every month",
          items: [
            item("Home", "/workspace", LayoutGrid),
            item("People", "/people", Users),
            item("Roster", "/roster", CalendarDays),
            item("Attendance", "/attendance", Fingerprint, attendanceCount > 0 ? String(attendanceCount) : null),
            item("Payroll", "/payroll", Wallet),
          ],
        },
        {
          title: "Setup",
          items: [
            item("Locations & Shifts", "/organization", Building2),
            ...(isHr ? [item("Fingerprint devices", "/devices", Cpu)] : []),
          ],
        },
        {
          title: "More",
          items: [item("Reports", "/reports", BarChart3), item("Leave & Certificates", "/compliance", ShieldCheck)],
        },
      ]
    : [
        {
          title: "Me",
          items: [
            item("Home", "/workspace", LayoutGrid),
            item("My attendance", "/attendance", Fingerprint),
            item("My payslips", "/payroll", Wallet),
          ],
        },
      ];

  return (
    <div className="min-h-screen flex bg-[#F7F8FA] text-gray-900">
      <aside className="w-64 shrink-0 bg-[#260D29] text-white flex flex-col justify-between select-none">
        <div>
          <div className="px-4 py-4 border-b border-white/10 flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-[#F59E0B] text-[#260D29] flex items-center justify-center shrink-0 shadow-sm">
              <Zap className="w-5 h-5 fill-current" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm tracking-tight truncate">PulseHr</div>
              <div className="text-[11px] text-white/65 truncate">{orgName}</div>
            </div>
          </div>

          <div className="px-3 pt-4">
            {groups.map((g) => (
              <div key={g.title} className="mb-4">
                <div className="px-2.5 pb-2 text-[10px] font-bold uppercase tracking-widest text-white/45">
                  {g.title}
                </div>
                <nav className="space-y-1">
                  {g.items.map((it) => {
                    const Icon = it.icon;
                    const active = isActive(it.href);
                    return (
                      <Link
                        key={it.href}
                        href={it.href}
                        className={
                          "flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition " +
                          (active ? "bg-white/15 text-white font-semibold" : "text-white/75 hover:bg-white/10 hover:text-white")
                        }
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="w-4 h-4 text-white/80" />
                          {it.label}
                        </span>
                        {it.badge && (
                          <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-white/15 text-white">
                            {it.badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </nav>
              </div>
            ))}

            <div className="px-2.5 pb-2 text-[10px] font-bold uppercase tracking-widest text-white/45">
              Team
            </div>
            <div className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs flex items-center justify-between">
              <span className="flex items-center gap-2 text-white/80">
                <Users className="w-3.5 h-3.5 text-[#F59E0B]" />
                Employees
              </span>
              <span className="font-bold text-white">{headcount}</span>
            </div>
          </div>
        </div>

        <div className="p-3 space-y-3 border-t border-white/10">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-8 w-8 rounded-full bg-[#F59E0B]/20 border border-[#F59E0B]/40 text-[#FBBF24] text-xs font-bold flex items-center justify-center shrink-0">
                {initials || "PH"}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">{fullName}</div>
                <div className="text-[10px] text-white/60 truncate">
                  {role.replace("_", " ")}
                </div>
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="p-1.5 rounded-lg text-white/65 hover:text-white hover:bg-white/10 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-gray-200 px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            {onSearchChange && (<>
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange?.(e.target.value)}
              placeholder="Search employees by name, role, or Bio ID..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#F7F8FA] border border-gray-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#260D29]"
            />
            </>)}
          </div>

          <div className="flex items-center gap-2.5">
            {onQuickPunch ? (
              <button
                type="button"
                onClick={onQuickPunch}
                className="px-3.5 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 text-xs font-semibold inline-flex items-center gap-1.5 transition"
              >
                <Fingerprint className="w-3.5 h-3.5 text-[#260D29]" />
                Simulate Fingerprint Punch
              </button>
            ) : (
              <Link
                href="/attendance"
                className="px-3.5 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 text-xs font-semibold inline-flex items-center gap-1.5 transition"
              >
                <Fingerprint className="w-3.5 h-3.5 text-[#260D29]" />
                Attendance
              </Link>
            )}

            {onQuickAddEmployee && (
              <button
                type="button"
                onClick={onQuickAddEmployee}
                className="px-3.5 py-2 rounded-lg bg-[#260D29] hover:bg-[#3A143E] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Employee
              </button>
            )}
          </div>
        </header>

        <main className="p-6 md:p-8 max-w-7xl w-full mx-auto space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}
