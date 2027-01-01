/* Admin: a square for each day's work, like GitHub. */
"use client";

import { useEffect, useRef, useState } from "react";
import type { WorkDay } from "@/lib/reports";

const DAY = 86_400_000;
const name = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/* One green from dark to light: more work is brighter. */
const SHADES = ["bg-white/[0.06]", "bg-signal/25", "bg-signal/45", "bg-signal/70", "bg-signal"];

/** One square for each day of the last year, like the graph on a GitHub profile. */
export function WorkGraph({ days, today }: { days: WorkDay[]; today: string }) {
  const counts = new Map(days.map((d) => [d.day, d.n])), end = Date.parse(`${today}T00:00:00Z`);
  const start = end - (52 * 7 + new Date(end).getUTCDay()) * DAY;
  const all = Array.from({ length: (end - start) / DAY + 1 }, (_, i) => { const day = new Date(start + i * DAY).toISOString().slice(0, 10); return { day, n: counts.get(day) ?? 0 }; });
  const most = Math.max(4, ...all.map((d) => d.n)), shade = (n: number) => (n === 0 ? 0 : Math.min(4, Math.ceil((n / most) * 4)));
  const total = all.reduce((sum, d) => sum + d.n, 0), busy = all.filter((d) => d.n).length;
  let streak = 0;
  for (let i = all.length - 1 - (all.at(-1)!.n ? 0 : 1); i >= 0 && all[i]!.n; i--) streak++;
  const [pick, setPick] = useState<WorkDay | null>(null), scroller = useRef<HTMLDivElement>(null);
  useEffect(() => { if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth; }, []); // newest first on a phone
  const weeks = Array.from({ length: Math.ceil(all.length / 7) }, (_, i) => all.slice(i * 7, i * 7 + 7));
  return (
    <section className="panel min-w-0 p-5">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1"><h2 className="text-lg">Your work</h2><p role="status" className="text-sm text-muted">{pick ? <><span className="text-ink">{pick.n} {pick.n === 1 ? "change" : "changes"}</span> on {name(pick.day)}</> : `${total.toLocaleString("en")} changes on ${busy} ${busy === 1 ? "day" : "days"} in the last year, ${streak} ${streak === 1 ? "day" : "days"} in a row now`}</p></div>
      <div ref={scroller} className="thin-scroll overflow-x-auto pb-2">
        <div className="w-max min-w-full" onPointerLeave={() => setPick(null)}>
          <div aria-hidden="true" className="flex gap-[3px] text-[0.68rem] text-low">{weeks.map((week, i) => { const month = week[0]!.day.slice(5, 7), before = weeks[i - 1]?.[0]!.day.slice(5, 7); return <span key={week[0]!.day} className="w-[13px] shrink-0 overflow-visible whitespace-nowrap">{month !== before && i < weeks.length - 2 && i > 0 ? new Date(`${week[0]!.day}T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }) : ""}</span>; })}</div>
          <div role="img" aria-label={`${total} changes in the last year, on ${busy} days`} className="mt-1.5 flex gap-[3px]">{weeks.map((week) => (
            <div key={week[0]!.day} className="grid auto-rows-[13px] gap-[3px]">{week.map((d) => <span key={d.day} className={`size-[13px] rounded-[3px] hover:ring-1 hover:ring-ink ${SHADES[shade(d.n)]}`} onPointerEnter={() => setPick(d)} onClick={() => setPick(d)} />)}</div>
          ))}</div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-low"><span>Counts every change saved here and every post sent out.</span><span className="flex items-center gap-1.5" aria-hidden="true">Less {SHADES.map((s) => <span key={s} className={`size-[11px] rounded-[2px] ${s}`} />)} More</span></div>
      <details className="mt-3 text-sm"><summary className="link w-fit text-muted">Show as a list</summary><ul className="mt-3 grid max-h-56 gap-1 overflow-y-auto sm:grid-cols-2">{all.filter((d) => d.n).toReversed().map((d) => <li key={d.day} className="flex justify-between gap-4 pr-4"><span className="text-muted">{name(d.day)}</span><span className="font-mono">{d.n}</span></li>)}</ul></details>
    </section>
  );
}
