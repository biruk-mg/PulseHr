"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, KeyRound, Plus } from "lucide-react";

interface DeviceRow {
  id: string;
  serialNumber: string;
  deviceName: string;
  branchName: string | null;
  lastHeartbeat: string | null;
  hasKey: boolean;
}

function lastSeen(iso: string | null): { text: string; ok: boolean } {
  if (!iso) return { text: "Never sent a punch", ok: false };
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  const ok = mins < 48 * 60;
  if (mins < 60) return { text: `${Math.max(mins, 0)} min ago`, ok };
  if (mins < 48 * 60) return { text: `${Math.floor(mins / 60)} h ago`, ok };
  return { text: `${Math.floor(mins / 1440)} days ago`, ok };
}

export function DevicesManager({ devices, branches }: { devices: DeviceRow[]; branches: { id: string; name: string }[] }) {
  const router = useRouter();
  const [serial, setSerial] = useState("");
  const [name, setName] = useState("");
  const [branchId, setBranchId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reveal, setReveal] = useState<{ serial: string; key: string } | null>(null);
  const [copied, setCopied] = useState(false);

  async function call(method: "POST" | "PATCH", body: unknown) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/devices", {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error?.message ?? "Something went wrong");
      setReveal({ serial: json.data.serialNumber, key: json.data.apiKey });
      setCopied(false);
      router.refresh();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function register(e: React.FormEvent) {
    e.preventDefault();
    const okay = await call("POST", { serialNumber: serial, deviceName: name, ...(branchId ? { branchId } : {}) });
    if (okay) {
      setSerial("");
      setName("");
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "https://your-site";
  const example = JSON.stringify({ punches: [{ biometricUserId: "17", punchTime: "2026-11-29T08:02:00+03:00" }] }, null, 2);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Fingerprint devices</h1>
        <p className="text-sm text-gray-600 mt-1">
          Register each device once. It gets a secret key that lets it send punches. Employees are matched by the ID
          enrolled on the device.
        </p>
      </div>

      {reveal && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2">
          <div className="font-semibold text-sm">Key for {reveal.serial}. Copy it now, it will not be shown again.</div>
          <div className="flex items-center gap-2">
            <code className="flex-1 break-all rounded bg-white border border-amber-200 px-3 py-2 text-xs">{reveal.key}</code>
            <button onClick={() => copy(reveal.key)} className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5">
              <Copy className="w-3.5 h-3.5" /> {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <button onClick={() => setReveal(null)} className="text-xs underline">I saved it</button>
        </div>
      )}

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</div>}

      <div className="rounded-xl border border-gray-200 bg-white">
        <div className="px-4 py-3 border-b border-gray-100 font-semibold text-sm">Your devices</div>
        {devices.length === 0 ? (
          <p className="px-4 py-6 text-sm text-gray-600">No devices yet. Register your first one below.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {devices.map((d) => {
              const seen = lastSeen(d.lastHeartbeat);
              return (
                <li key={d.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <span className={"h-2.5 w-2.5 rounded-full " + (seen.ok ? "bg-emerald-500" : "bg-gray-300")} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold">{d.deviceName}</div>
                    <div className="text-xs text-gray-500">
                      {d.serialNumber}{d.branchName ? ` · ${d.branchName}` : ""} · {seen.text}
                      {!d.hasKey && " · needs a new key"}
                    </div>
                  </div>
                  <button
                    disabled={busy}
                    onClick={() => confirm("Issue a new key? The device stops working until it is updated with it.") && call("PATCH", { id: d.id })}
                    className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-gray-50 disabled:opacity-50"
                  >
                    <KeyRound className="w-3.5 h-3.5" /> New key
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <form onSubmit={register} className="rounded-xl border border-gray-200 bg-white p-4 grid gap-3 sm:grid-cols-4 items-end">
        <label className="text-xs font-semibold">Serial number
          <input required minLength={3} value={serial} onChange={(e) => setSerial(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>
        <label className="text-xs font-semibold">Name
          <input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} placeholder="Front door" className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>
        <label className="text-xs font-semibold">Location
          <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal bg-white">
            <option value="">Not set</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
        <button disabled={busy} className="rounded-lg bg-[#260D29] text-white px-4 py-2 text-sm font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50">
          <Plus className="w-4 h-4" /> Register device
        </button>
      </form>

      <details className="rounded-xl border border-gray-200 bg-white p-4 text-sm">
        <summary className="font-semibold cursor-pointer">How the device or bridge program sends punches</summary>
        <div className="mt-3 space-y-2 text-gray-700">
          <p>Send a POST request to <code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded">{origin}/api/biometric/webhook</code> with these headers:</p>
          <ul className="list-disc pl-5 text-xs space-y-1">
            <li><code>x-device-serial</code>: the serial number above</li>
            <li><code>x-device-key</code>: the secret key (or <code>Authorization: Bearer</code>)</li>
          </ul>
          <pre className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs overflow-x-auto">{example}</pre>
          <p className="text-xs text-gray-500">
            Most ZKTeco terminals cannot call a web address directly. They need a small bridge program that reads the
            device and forwards punches here. Sending the same punch twice is safe.
          </p>
        </div>
      </details>
    </div>
  );
}
