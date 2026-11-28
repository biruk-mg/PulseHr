"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Mail, ArrowRight, ArrowLeft } from "lucide-react";

// Demo quick-fill is for local development only. Set NEXT_PUBLIC_SHOW_DEMO_LOGIN=true to show it.
const SHOW_DEMO = process.env.NEXT_PUBLIC_SHOW_DEMO_LOGIN === "true";
const DEMO_PASSWORD = process.env.NEXT_PUBLIC_DEMO_LOGIN_PASSWORD ?? "";

const DEMO_ACCOUNTS = [
  { label: "Super Admin (GM)", email: "selam.tadesse@habeshatable.et", role: "Full Access & Payroll" },
  { label: "Dept Manager (Head Chef)", email: "dawit.bekele@habeshatable.et", role: "Kitchen Roster & Attendance" },
  { label: "Employee (Shift Captain)", email: "hanna.mekonnen@habeshatable.et", role: "Self-Service & Own Payslip" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState(SHOW_DEMO ? DEMO_ACCOUNTS[0]!.email : "");
  const [password, setPassword] = useState(SHOW_DEMO ? DEMO_PASSWORD : "");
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

          {SHOW_DEMO && (
          <div className="pt-4 border-t border-gray-100">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-2">
              Quick-Fill Seeded Demo Roles (development only)
            </p>
            <div className="space-y-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(DEMO_PASSWORD);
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
          )}
        </form>
      </div>
    </main>
  );
}
