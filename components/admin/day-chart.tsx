/* Admin: a bar for each day. */
"use client";

import { useState } from "react";

const long = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
/** 7 -> 8, 23 -> 25, 130 -> 200: a top line that reads easily. */
const top = (n: number) => { const size = 10 ** Math.floor(Math.log10(Math.max(n, 1))); return [1, 2, 4, 5, 8, 10].map((m) => m * size).find((m) => m >= Math.max(n, 2))!; };

/** One count for each day. Point at a day, or move to it with the keyboard, to read it. */
export function DayChart({ title, note, days }: { title: string; note: string; days: { day: string; n: number }[] }) {
  const [at, setAt] = useState<number | null>(null);
  const total = days.reduce((sum, d) => sum + d.n, 0), most = top(Math.max(...days.map((d) => d.n))), pick = at === null ? null : days[at]!;
  return (
    <figure className="panel p-5">
      <figcaption className="flex items-start justify-between gap-4">
        <span><span className="block font-semibold">{title}</span><span className="block text-sm text-low">{pick ? long(pick.day) : note}</span></span>
        <span className="font-display text-[1.75rem] font-semibold leading-none tabular-nums">{(pick ? pick.n : total).toLocaleString("en")}</span>
      </figcaption>
      <div className="relative mt-5 h-32" onPointerLeave={() => setAt(null)}>
        {[1, 0.5].map((share) => <span key={share} aria-hidden="true" className="absolute inset-x-0 border-t border-line" style={{ bottom: `${share * 100}%` }}><span className="absolute right-0 top-0.5 font-mono text-[0.68rem] text-low">{most * share}</span></span>)}
        <div role="group" aria-label={`${title}, by day`} className="absolute inset-0 flex items-end border-b border-edge pr-8">
          {days.map((d, i) => (
            <button key={d.day} type="button" tabIndex={i === (at ?? days.length - 1) ? 0 : -1} aria-label={`${long(d.day)}: ${d.n}`} className="flex h-full min-w-0 flex-1 cursor-default items-end justify-center px-px" onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)}
              onKeyDown={(e) => { const next = e.key === "ArrowLeft" ? e.currentTarget.previousElementSibling : e.key === "ArrowRight" ? e.currentTarget.nextElementSibling : null; if (next instanceof HTMLElement) { e.preventDefault(); next.focus(); } }}>
              <span className={`block w-full max-w-6 rounded-t-[4px] bg-signal transition-opacity ${at !== null && at !== i ? "opacity-45" : ""}`} style={{ height: `${(d.n / most) * 100}%` }} />
            </button>
          ))}
        </div>
      </div>
      <p aria-hidden="true" className="mt-2 flex justify-between pr-8 text-xs text-low"><span>{long(days[0]!.day)}</span><span>{long(days.at(-1)!.day)}</span></p>
    </figure>
  );
}
