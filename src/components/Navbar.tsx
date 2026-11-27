"use client";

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
