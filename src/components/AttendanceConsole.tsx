"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Lock } from "lucide-react";

interface Row {
  id: string;
  date: string;
  name: string;
  code: string;
  branch: string;
  bioId: string;
  inAt: string | null;
  outAt: string | null;
  workedMinutes: number;
  lateMinutes: number;
  status: string;
  locked: boolean;
}

interface Props {
  month: string;
  prevMonth: string;
  nextMonth: string;
  problemsOnly: boolean;
  canEdit: boolean;
  title: string;
  employees: { id: string; name: string; bioId: string }[];
  records: Row[];
}

const LABEL: Record<string, { text: string; cls: string }> = {
  PRESENT: { text: "Present", cls: "bg-emerald-50 text-emerald-700" },
  LATE: { text: "Late", cls: "bg-amber-50 text-amber-800" },
  ABSENT: { text: "Absent", cls: "bg-red-50 text-red-700" },
  WEEKLY_REST_DAY: { text: "Rest day", cls: "bg-gray-100 text-gray-600" },
  PUBLIC_HOLIDAY: { text: "Holiday", cls: "bg-gray-100 text-gray-600" },
  ON_LEAVE: { text: "On leave", cls: "bg-blue-50 text-blue-700" },
  MISSING_OUT_PUNCH: { text: "Missing check-out", cls: "bg-red-50 text-red-700 font-bold" },
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthLabel = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
const hm = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() + 3 * 3600_000).toISOString().slice(11, 16) : "—");
const hours = (mins: number) => (mins ? `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, "0")}m` : "—");

function plusDay(ymd: string, n: number) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function AttendanceConsole({ month, prevMonth, nextMonth, problemsOnly, canEdit, title, employees, records }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [fixing, setFixing] = useState<string | null>(null);
  const [fixTime, setFixTime] = useState("");

  const today = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
  const [manual, setManual] = useState({ bioId: "", date: today, time: "08:00", type: "CHECK_IN", reason: "" });
  const [recalcDate, setRecalcDate] = useState(today);

  const count = (s: string[]) => records.filter((r) => s.includes(r.status)).length;
  const problems = records.filter((r) => r.status === "MISSING_OUT_PUNCH" || r.status === "ABSENT");
  const shown = problemsOnly ? problems : records;

  async function send(url: string, body: unknown, okText: string) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error?.message ?? "Could not save");
      setMsg({ ok: true, text: okText });
      router.refresh();
      return true;
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Could not save" });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveFix(r: Row) {
    if (!fixTime) return;
    const inHm = hm(r.inAt);
    const date = fixTime < inHm ? plusDay(r.date, 1) : r.date; // check-out after midnight
    const punchTime = new Date(`${date}T${fixTime}:00+03:00`).toISOString();
    const okay = await send(
      "/api/attendance/punch",
      { biometricUserId: r.bioId, punchTime, punchType: "CHECK_OUT", reason: "Missing check-out entered by hand" },
      `Check-out ${fixTime} saved for ${r.name}.`
    );
    if (okay) {
      setFixing(null);
      setFixTime("");
    }
  }

  async function addPunch(e: React.FormEvent) {
    e.preventDefault();
    const punchTime = new Date(`${manual.date}T${manual.time}:00+03:00`).toISOString();
    await send(
      "/api/attendance/punch",
      { biometricUserId: manual.bioId, punchTime, punchType: manual.type, reason: manual.reason || "Entered by hand" },
      "Punch saved."
    );
  }

  const q = (m: string, f = problemsOnly) => `/attendance?month=${m}${f ? "&filter=problems" : ""}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="text-sm text-gray-600 mt-1">What each person did, built from fingerprint punches and the roster.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={q(prevMonth)} className="p-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50"><ChevronLeft className="w-4 h-4" /></Link>
          <span className="text-sm font-semibold w-36 text-center">{monthLabel(month)}</span>
          <Link href={q(nextMonth)} className="p-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50"><ChevronRight className="w-4 h-4" /></Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {[
          ["Present", count(["PRESENT"]), "text-emerald-700"],
          ["Late", count(["LATE"]), "text-amber-700"],
          ["Absent", count(["ABSENT"]), "text-red-700"],
          ["Missing check-out", count(["MISSING_OUT_PUNCH"]), "text-red-700"],
        ].map(([label, n, cls]) => (
          <span key={String(label)} className="rounded-lg border border-gray-200 bg-white px-3 py-1.5">
            <b className={"text-sm " + cls}>{n}</b> {label}
          </span>
        ))}
        <span className="grow" />
        <Link href={q(month, false)} className={"rounded-lg px-3 py-1.5 font-semibold border " + (!problemsOnly ? "bg-[#260D29] text-white border-[#260D29]" : "bg-white border-gray-200")}>All days</Link>
        <Link href={q(month, true)} className={"rounded-lg px-3 py-1.5 font-semibold border " + (problemsOnly ? "bg-[#260D29] text-white border-[#260D29]" : "bg-white border-gray-200")}>Problems only ({problems.length})</Link>
      </div>

      {msg && (
        <div className={"rounded-lg border px-4 py-2 text-sm " + (msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700")}>{msg.text}</div>
      )}

      <div className="rounded-xl border border-gray-200 bg-white overflow-x-auto">
        <table className="w-full text-xs min-w-[720px]">
          <thead>
            <tr className="border-b border-gray-100 text-left text-gray-500">
              <th className="px-4 py-2.5 font-semibold">Date</th>
              <th className="px-4 py-2.5 font-semibold">Employee</th>
              <th className="px-4 py-2.5 font-semibold">In</th>
              <th className="px-4 py-2.5 font-semibold">Out</th>
              <th className="px-4 py-2.5 font-semibold">Worked</th>
              <th className="px-4 py-2.5 font-semibold">Late</th>
              <th className="px-4 py-2.5 font-semibold">Result</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-gray-500">
                {problemsOnly ? "No problems this month." : "No attendance for this month yet. It appears once devices send punches or you add one below."}
              </td></tr>
            )}
            {shown.map((r) => {
              const l = LABEL[r.status] ?? { text: r.status, cls: "bg-gray-100 text-gray-700" };
              const canFix = canEdit && r.status === "MISSING_OUT_PUNCH" && !r.locked;
              return (
                <tr key={r.id} className="border-b border-gray-50 align-top">
                  <td className="px-4 py-2.5 font-mono">{r.date}</td>
                  <td className="px-4 py-2.5"><div className="font-semibold text-sm">{r.name}</div><div className="text-gray-500">{r.code}{r.branch ? ` · ${r.branch}` : ""}</div></td>
                  <td className="px-4 py-2.5">{hm(r.inAt)}</td>
                  <td className="px-4 py-2.5">{hm(r.outAt)}</td>
                  <td className="px-4 py-2.5">{hours(r.workedMinutes)}</td>
                  <td className="px-4 py-2.5">{r.lateMinutes ? `${r.lateMinutes} min` : "—"}</td>
                  <td className="px-4 py-2.5">
                    <span className={"rounded-full px-2.5 py-0.5 text-[11px] font-semibold " + l.cls}>{l.text}</span>
                    {r.locked && <Lock className="inline w-3 h-3 ml-1.5 text-gray-400" />}
                    {canFix && fixing !== r.id && (
                      <button onClick={() => { setFixing(r.id); setFixTime(""); }} className="ml-2 underline font-semibold">Fix</button>
                    )}
                    {canFix && fixing === r.id && (
                      <div className="mt-2 flex items-center gap-2">
                        <input type="time" value={fixTime} onChange={(e) => setFixTime(e.target.value)} className="rounded-md border border-gray-300 px-2 py-1" aria-label="Check-out time" />
                        <button disabled={busy || !fixTime || !r.bioId} onClick={() => saveFix(r)} className="rounded-md bg-[#260D29] text-white px-3 py-1 font-semibold disabled:opacity-50">Save out time</button>
                        <button onClick={() => setFixing(null)} className="underline">Cancel</button>
                        {!r.bioId && <span className="text-red-700">Give this person a fingerprint ID in People first.</span>}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {canEdit && (
        <details className="rounded-xl border border-gray-200 bg-white p-4 text-sm">
          <summary className="font-semibold cursor-pointer">Add a punch by hand or recalculate a day</summary>
          <form onSubmit={addPunch} className="mt-4 grid gap-3 sm:grid-cols-5 items-end">
            <label className="text-xs font-semibold sm:col-span-2">Employee
              <select required value={manual.bioId} onChange={(e) => setManual({ ...manual, bioId: e.target.value })} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal bg-white">
                <option value="">Choose…</option>
                {employees.map((e) => <option key={e.id} value={e.bioId}>{e.name}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold">Date
              <input type="date" required value={manual.date} onChange={(e) => setManual({ ...manual, date: e.target.value })} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
            </label>
            <label className="text-xs font-semibold">Time
              <input type="time" required value={manual.time} onChange={(e) => setManual({ ...manual, time: e.target.value })} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
            </label>
            <label className="text-xs font-semibold">Type
              <select value={manual.type} onChange={(e) => setManual({ ...manual, type: e.target.value })} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal bg-white">
                <option value="CHECK_IN">Check-in</option>
                <option value="CHECK_OUT">Check-out</option>
              </select>
            </label>
            <label className="text-xs font-semibold sm:col-span-4">Reason (optional)
              <input value={manual.reason} onChange={(e) => setManual({ ...manual, reason: e.target.value })} placeholder="Forgot to scan" className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
            </label>
            <button disabled={busy} className="rounded-lg bg-[#260D29] text-white px-4 py-2 text-sm font-semibold disabled:opacity-50">Save punch</button>
          </form>
          <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-gray-100 pt-4">
            <label className="text-xs font-semibold">Recalculate attendance for
              <input type="date" value={recalcDate} onChange={(e) => setRecalcDate(e.target.value)} className="mt-1 block rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
            </label>
            <button disabled={busy} onClick={() => send("/api/attendance", { workDate: new Date(`${recalcDate}T12:00:00+03:00`).toISOString() }, "Day recalculated.")} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold hover:bg-gray-50 disabled:opacity-50">Recalculate</button>
            <span className="text-xs text-gray-500">Use after changing a roster or adding leave. Locked days never change.</span>
          </div>
        </details>
      )}
    </div>
  );
}
