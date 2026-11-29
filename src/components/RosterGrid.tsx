"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ArrowLeftRight, Lock } from "lucide-react";

export interface RosterEmployee {
  id: string;
  name: string;
  code: string;
  branchName: string | null;
  /** Values: "REST", "S:<shiftId>", "CLEAR" (nothing scheduled). */
  cells: Record<string, { weekly: string; override: string | null; note: string | null }>;
}

interface Props {
  weekStart: string;
  days: string[];
  employees: RosterEmployee[];
  shifts: { id: string; name: string; colorHex: string }[];
  branches: { id: string; name: string }[];
  branchId: string;
  lockedDates: string[];
}

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DOW_FULL = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];

function shiftDays(ymd: string, n: number) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function toChange(value: string) {
  if (value === "REST") return { mode: "REST" as const };
  if (value.startsWith("S:")) return { mode: "SHIFT" as const, shiftTemplateId: value.slice(2) };
  return { mode: "CLEAR" as const };
}

export function RosterGrid({ weekStart, days, employees, shifts, branches, branchId, lockedDates }: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<"week" | "date">("week");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [swap, setSwap] = useState({ open: false, a: "", b: "", date: days[0]!, note: "" });

  const locked = new Set(lockedDates);
  const shiftName = (v: string) => (v === "REST" ? "Rest" : v.startsWith("S:") ? (shifts.find((s) => s.id === v.slice(2))?.name ?? "Shift") : "—");
  const query = (week: string, branch = branchId) => `/roster?week=${week}${branch ? `&branch=${branch}` : ""}`;

  async function post(url: string, body: unknown, okText: string) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error?.message ?? "Could not save");
      setMessage({ ok: true, text: okText });
      router.refresh();
      return true;
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : "Could not save" });
      return false;
    } finally {
      setBusy(false);
    }
  }

  function onCell(emp: RosterEmployee, ymd: string, idx: number, value: string) {
    if (mode === "week") {
      return post("/api/roster/weekly", { employeeId: emp.id, dayOfWeek: DOW_FULL[idx], change: toChange(value) }, `${emp.name}: every ${DOW[idx]} updated.`);
    }
    return post("/api/roster/override", { employeeId: emp.id, date: ymd, change: toChange(value) }, `${emp.name}: ${ymd} changed for this date only.`);
  }

  async function doSwap(e: React.FormEvent) {
    e.preventDefault();
    const okay = await post("/api/roster/swap", { employeeAId: swap.a, employeeBId: swap.b, date: swap.date, note: swap.note || undefined }, "Shifts swapped for that date.");
    if (okay) setSwap((s) => ({ ...s, open: false, a: "", b: "", note: "" }));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Roster</h1>
          <p className="text-sm text-gray-600 mt-1">Who works which shift, and who rests, each day of the week.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={query(shiftDays(weekStart, -7))} className="p-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50"><ChevronLeft className="w-4 h-4" /></Link>
          <span className="text-sm font-semibold w-44 text-center">{weekStart} to {days[6]}</span>
          <Link href={query(shiftDays(weekStart, 7))} className="p-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50"><ChevronRight className="w-4 h-4" /></Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5 text-xs font-semibold">
          {([["week", "Every week"], ["date", "This date only"]] as const).map(([m, label]) => (
            <button key={m} onClick={() => setMode(m)} className={"px-3 py-1.5 rounded-md " + (mode === m ? "bg-[#260D29] text-white" : "text-gray-700")}>{label}</button>
          ))}
        </div>
        <select value={branchId} onChange={(e) => router.push(query(weekStart, e.target.value))} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs">
          <option value="">All locations</option>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <button onClick={() => setSwap((s) => ({ ...s, open: !s.open }))} className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-gray-50">
          <ArrowLeftRight className="w-3.5 h-3.5" /> Swap two people
        </button>
        <span className="text-xs text-gray-500">
          {mode === "week" ? "Changes repeat every week from now on." : "Changes apply to that one date only (sick cover, events, swaps)."}
        </span>
      </div>

      {message && (
        <div className={"rounded-lg border px-4 py-2 text-sm " + (message.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700")}>{message.text}</div>
      )}

      {swap.open && (
        <form onSubmit={doSwap} className="rounded-xl border border-gray-200 bg-white p-4 grid gap-3 sm:grid-cols-5 items-end">
          {(["a", "b"] as const).map((k) => (
            <label key={k} className="text-xs font-semibold">{k === "a" ? "Person 1" : "Person 2"}
              <select required value={swap[k]} onChange={(e) => setSwap({ ...swap, [k]: e.target.value })} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal bg-white">
                <option value="">Choose…</option>
                {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </label>
          ))}
          <label className="text-xs font-semibold">Date
            <select value={swap.date} onChange={(e) => setSwap({ ...swap, date: e.target.value })} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal bg-white">
              {days.map((d, i) => <option key={d} value={d} disabled={locked.has(d)}>{DOW[i]} {d}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold">Note (optional)
            <input value={swap.note} onChange={(e) => setSwap({ ...swap, note: e.target.value })} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
          </label>
          <button disabled={busy} className="rounded-lg bg-[#260D29] text-white px-4 py-2 text-sm font-semibold disabled:opacity-50">Swap</button>
        </form>
      )}

      <div className="rounded-xl border border-gray-200 bg-white overflow-x-auto">
        <table className="w-full text-xs min-w-[900px]">
          <thead>
            <tr className="border-b border-gray-100 text-left text-gray-500">
              <th className="px-3 py-2.5 font-semibold w-48">Employee</th>
              {days.map((d, i) => (
                <th key={d} className="px-2 py-2.5 font-semibold">
                  {DOW[i]} <span className="text-gray-400 font-normal">{d.slice(5)}</span>
                  {locked.has(d) && <Lock className="inline w-3 h-3 ml-1 text-gray-400" />}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {employees.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">No employees here yet. Add people first.</td></tr>
            )}
            {employees.map((emp) => (
              <tr key={emp.id} className="border-b border-gray-50 align-top">
                <td className="px-3 py-2">
                  <div className="font-semibold text-sm">{emp.name}</div>
                  <div className="text-gray-500">{emp.code}{emp.branchName ? ` · ${emp.branchName}` : ""}</div>
                </td>
                {days.map((ymd, idx) => {
                  const c = emp.cells[ymd]!;
                  const value = mode === "date" ? (c.override ?? c.weekly) : c.weekly;
                  const disabled = busy || locked.has(ymd);
                  return (
                    <td key={ymd} className="px-1.5 py-2">
                      <select
                        disabled={disabled}
                        value={value}
                        onChange={(e) => onCell(emp, ymd, idx, e.target.value)}
                        className={"w-full rounded-md border px-1.5 py-1.5 bg-white " + (c.override && mode === "date" ? "border-amber-400" : "border-gray-200") + (value === "REST" ? " text-gray-400" : "")}
                      >
                        <option value="CLEAR">{mode === "date" && c.override ? "Back to weekly pattern" : "— not scheduled —"}</option>
                        <option value="REST">Rest day</option>
                        {shifts.map((s) => <option key={s.id} value={`S:${s.id}`}>{s.name}</option>)}
                      </select>
                      {c.override && (
                        <div className="mt-1 text-[10px] font-semibold text-amber-700" title={c.note ?? undefined}>
                          This date: {shiftName(c.override)}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500">Amber means a one-day change is set. Days in a finalized payroll month are locked.</p>
    </div>
  );
}
