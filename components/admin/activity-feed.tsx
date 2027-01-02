/* Admin: the live list of what people are doing. Refreshes by itself. */
"use client";

import { useEffect, useState } from "react";
import type { Activity } from "@/lib/events";
import { EVENT_WORDS } from "@/lib/event-words";
import { contact } from "@/lib/phone";

type Row = Omit<Activity, "at"> & { at: string };
const SAYS: Partial<Record<Activity["type"], (row: Row) => string>> = {
  SIGNUP: (r) => `joined with ${r.meta?.provider ?? "email"}`,
  LOGIN: (r) => `signed in with ${r.meta?.provider ?? "email"}`,
  COURSE_VIEW: (r) => `looked at ${r.target_title}`,
  LESSON_COMPLETE: (r) => `finished ${r.target_title}`,
  PRODUCT_DOWNLOAD: (r) => `opened ${r.target_title}`,
  CHECKOUT_INIT: (r) => `started paying for ${r.target_title}`,
  PURCHASE_SUCCESS: (r) => `bought ${r.target_title}${r.meta?.amount ? ` for ${r.meta.currency} ${r.meta.amount}` : ""}`,
  CERTIFICATE_ISSUED: (r) => `earned the certificate for ${r.target_title}`,
  FREE_ENROLL: (r) => `enrolled free in ${r.target_title}`,
};
/** Things that aren't about someone with an account start with what happened. */
const says = (row: Row) => SAYS[row.type]?.(row) ?? `${EVENT_WORDS[row.type] ?? row.type}${row.target_title && `: ${row.target_title}`}`;
const time = (at: string) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** Asks for new activity every 15 seconds while this page is in front of you. */
export function ActivityFeed({ initial }: { initial: Row[] }) {
  const [rows, setRows] = useState(initial);
  const [stale, setStale] = useState(false);
  useEffect(() => {
    const timer = setInterval(async () => {
      if (document.hidden) return;
      const next = await fetch("/api/admin/activity").then((r) => (r.ok ? (r.json() as Promise<Row[]>) : null), () => null);
      setStale(!next);
      if (next) setRows(next);
    }, 15_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <section className="panel">
      <div className="flex items-center justify-between gap-4 px-5 pb-4 pt-5"><h2 className="text-lg">Activity</h2><p role="status" className={`text-sm ${stale ? "text-warn" : "text-low"}`}>{stale ? "Can't refresh. Trying again." : "Refreshes every 15 seconds"}</p></div>
      {rows.length === 0 ? <p className="border-t border-line px-5 py-10 text-center text-muted">Nothing yet. Sign-ins, views and purchases show up here.</p> : (
        <ol className="thin-scroll max-h-[34rem] overflow-y-auto">
          {rows.map((row) => (
            <li key={row.id} className="fade flex flex-wrap items-baseline gap-x-4 gap-y-0.5 border-t border-line px-5 py-2.5 text-[0.93rem]">
              <time dateTime={row.at} className="w-28 shrink-0 font-mono text-[0.78rem] text-low">{time(row.at)}</time>
              <span className="min-w-0 flex-1 basis-60 break-words"><span className={row.email ? "font-medium" : "text-muted"}>{row.email ? contact(row.email) : SAYS[row.type] ? "A visitor" : ""}</span> <span className={row.type === "PURCHASE_SUCCESS" ? "text-ok" : "text-muted"}>{says(row)}</span></span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
