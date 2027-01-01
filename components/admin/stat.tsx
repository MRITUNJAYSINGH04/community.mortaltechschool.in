/* Admin: one figure with its change and a small graph. */
"use client";

import { useState } from "react";

const long = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const plain = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const show = (n: number, money: boolean) => (money ? "₹" : "") + plain.format(Math.round(n));

/** A figure for the period, how it compares with the one before, and a line of its days. Point at the line, or use the arrow keys, to read one day. */
export function Stat({ label, now, before, days, money = false, note }: { label: string; now: number; before: number; days: { day: string; n: number }[]; money?: boolean; note?: string }) {
  const [at, setAt] = useState<number | null>(null);
  const most = Math.max(1, ...days.map((d) => d.n)), x = (i: number) => (days.length < 2 ? 50 : (i / (days.length - 1)) * 100), y = (n: number) => 94 - (n / most) * 86;
  const line = days.map((d, i) => `${x(i)},${y(d.n)}`).join(" "), pick = at === null ? null : days[at]!;
  const change = before ? Math.round(((now - before) / before) * 100) : null;
  return (
    <div className="flex min-w-0 flex-col bg-surface p-4 sm:p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1.5 truncate font-display text-[1.55rem] sm:text-[1.9rem] font-semibold leading-none tracking-[-0.03em]">{show(pick ? pick.n : now, money)}</p>
      <p className="mt-2 text-[0.8rem] text-low">{pick ? long(pick.day) : change === null ? (now ? "Nothing in the period before" : "Nothing yet") : <><span className={change < 0 ? "text-warn" : change > 0 ? "text-ok" : ""}>{change > 0 ? "▲" : change < 0 ? "▼" : ""} {Math.abs(change)}%</span> from {show(before, money)}</>}</p>
      <div role="img" tabIndex={0} aria-label={`${label} by day. ${days.map((d) => `${long(d.day)} ${Math.round(d.n)}`).slice(-7).join(", ")}`} className="relative mt-4 h-12 touch-pan-y"
        onPointerMove={(e) => { const box = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(days.length - 1, Math.round(((e.clientX - box.left) / box.width) * (days.length - 1))))); }} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
        onKeyDown={(e) => { const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0; if (step) { e.preventDefault(); setAt((i) => Math.max(0, Math.min(days.length - 1, (i ?? days.length) + step))); } }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="size-full overflow-visible"><polygon points={`0,100 ${line} 100,100`} className="fill-signal/10" /><polyline points={line} fill="none" vectorEffect="non-scaling-stroke" strokeWidth="2" strokeLinejoin="round" className="stroke-signal" /></svg>
        {pick && <span aria-hidden="true" className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-signal ring-2 ring-surface" style={{ left: `${x(at!)}%`, top: `${y(pick.n)}%` }} />}
      </div>
      {note && <p className="mt-2 text-[0.75rem] text-low">{note}</p>}
    </div>
  );
}
