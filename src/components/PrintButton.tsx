"use client";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="px-4 py-2 rounded-lg bg-brand-plum text-white text-xs font-semibold print:hidden"
    >
      Print / Save as PDF
    </button>
  );
}
