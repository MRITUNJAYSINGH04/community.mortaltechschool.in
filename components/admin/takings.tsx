/* Admin: money earned for each period, with a graph. */
"use client";

import { useState } from "react";
import type { Takings as Data } from "@/lib/reports";
import { Table } from "./table";

const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const date = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
/** The top line of the graph: the next round figure, and never under ₹100, so a period with nothing in it still has one. */
const top = (n: number) => { const least = Math.max(n, 100), size = 10 ** Math.floor(Math.log10(least)); return [1, 2, 4, 5, 8, 10].map((m) => m * size).find((m) => m >= least)!; };
const hour = (h: number) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;

type Bar = { name: string; n: number; orders: number };
type Day = Data["days"][number];
const total = (list: { n: number; orders: number }[]) => list.reduce((t, d) => ({ n: t.n + d.n, orders: t.orders + d.orders }), { n: 0, orders: 0 });

/** Each period, the one before it, and how its graph is cut up. */
const PERIODS = [
  { id: "today", name: "Today", days: 1, cut: "by hour" }, { id: "week", name: "Last 7 days", days: 7, cut: "by day" }, { id: "month", name: "Last 30 days", days: 30, cut: "by day" },
  { id: "quarter", name: "Last 3 months", days: 91, cut: "by week" }, { id: "year", name: "Last 12 months", days: 365, cut: "by month" },
] as const;
type Period = (typeof PERIODS)[number];

function bars({ id }: Period, now: Day[], hours: Data["hours"]): Bar[] {
  if (id === "today") return hours.slice(24).map((h, i) => ({ name: `${hour(i)} to ${hour((i + 1) % 24)}`, ...h }));
  if (id === "week" || id === "month") return now.map((d) => ({ name: date(d.day), n: d.n, orders: d.orders }));
  if (id === "quarter") return Array.from({ length: 13 }, (_, i) => { const week = now.slice(i * 7, i * 7 + 7); return { name: `${date(week[0]!.day)} to ${date(week[6]!.day)}`, ...total(week) }; });
  const months = new Map<string, Day[]>();
  for (const d of now) months.set(d.day.slice(0, 7), [...(months.get(d.day.slice(0, 7)) ?? []), d]);
  return [...months].map(([month, list]) => ({ name: new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }), ...total(list) }));
}

/** Money earned today, this week, month, quarter and year. Pick one to see its graph. */
export function Takings({ days, hours, all, converted }: Data) {
  const [pick, setPick] = useState<Period>(PERIODS[2]), [at, setAt] = useState<number | null>(null);
  const span = (length: number, back = 0) => days.slice(days.length - length * (back + 1), days.length - length * back);
  const list = bars(pick, span(pick.days), hours), most = top(Math.max(...list.map((b) => b.n))), one = at === null ? null : list[at], sum = total(list);
  const sales = (n: number) => `${n.toLocaleString("en-IN")} ${n === 1 ? "sale" : "sales"}`;
  return (
    <>
      <div role="group" aria-label="Period" className="mb-6 grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-5">
        {PERIODS.map((p) => {
          const now = total(span(p.days)), before = total(span(p.days, 1)), change = before.n ? Math.round(((now.n - before.n) / before.n) * 100) : null;
          return (
            <button key={p.id} type="button" aria-pressed={p.id === pick.id} onClick={() => { setPick(p); setAt(null); }} className="min-w-0 border-t-2 border-transparent bg-surface p-4 sm:p-5 max-lg:last:col-span-2 text-left hover:bg-raised aria-pressed:border-signal aria-pressed:bg-raised">
              <span className="block text-sm text-muted">{p.name}</span>
              <span className="mt-1.5 block truncate font-display text-[1.7rem] font-semibold leading-none tracking-[-0.03em]">{rupees(now.n)}</span>
              <span className="mt-2 block text-[0.8rem] text-low">{sales(now.orders)}{change !== null && <>, <span className={change < 0 ? "text-warn" : change > 0 ? "text-ok" : ""}>{change > 0 ? "▲" : change < 0 ? "▼" : ""} {Math.abs(change)}%</span></>}</span>
            </button>
          );
        })}
      </div>

      <figure className="panel mb-6 p-5">
        <figcaption className="flex flex-wrap items-start justify-between gap-4">
          <span><span className="block text-lg font-semibold">{pick.name}, {pick.cut}</span><span className="block text-sm text-low">{one ? `${one.name}, ${sales(one.orders)}` : `${sales(sum.orders)}. Choose a bar to read it.`}</span></span>
          <span className="font-display text-[2rem] font-semibold leading-none tabular-nums">{rupees(one ? one.n : sum.n)}</span>
        </figcaption>
        <div className="relative mt-6 h-56" onPointerLeave={() => setAt(null)}>
          {[1, 0.5].map((share) => <span key={share} aria-hidden="true" className="absolute inset-x-0 border-t border-line" style={{ bottom: `${share * 100}%` }}><span className="absolute right-0 top-0.5 font-mono text-[0.68rem] text-low">{rupees(most * share)}</span></span>)}
          <div role="group" aria-label={`${pick.name}, ${pick.cut}`} className="absolute inset-0 flex items-end border-b border-edge pr-16">
            {list.map((b, i) => (
              <button key={b.name} type="button" tabIndex={i === (at ?? list.length - 1) ? 0 : -1} aria-label={`${b.name}: ${rupees(b.n)}, ${sales(b.orders)}`} className="flex h-full min-w-0 flex-1 cursor-default items-end justify-center px-px" onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)}
                onKeyDown={(e) => { const next = e.key === "ArrowLeft" ? e.currentTarget.previousElementSibling : e.key === "ArrowRight" ? e.currentTarget.nextElementSibling : null; if (next instanceof HTMLElement) { e.preventDefault(); next.focus(); } }}>
                <span className={`block w-full max-w-10 rounded-t-[4px] bg-signal transition-opacity ${at !== null && at !== i ? "opacity-45" : ""}`} style={{ height: `${(b.n / most) * 100}%` }} />
              </button>
            ))}
          </div>
        </div>
        <p aria-hidden="true" className="mt-2 flex justify-between pr-16 text-xs text-low"><span>{list[0]!.name.split(" to ")[0]}</span><span>{list.at(-1)!.name.split(" to ").at(-1)}</span></p>
        <details className="mt-4"><summary className="link w-fit text-sm text-muted">Show as a table</summary><div className="mt-3"><Table empty="No sales in this period." head={["When", "Revenue", "Sales"]} rows={list.filter((b) => b.orders).toReversed().map((b) => ({ key: b.name, cells: [b.name, <span key="n" className="font-mono">{rupees(b.n)}</span>, <span key="o" className="font-mono">{b.orders}</span>] }))} /></div></details>
      </figure>
      <p className="text-sm text-low">All time: <strong className="text-ink">{rupees(all.n)}</strong> from {sales(all.orders)}. The percentages compare with the same number of days before. Refunded and free orders are left out, and Razorpay&apos;s fees are not taken off.{converted && " Other currencies are added at today's rate."}</p>
    </>
  );
}
