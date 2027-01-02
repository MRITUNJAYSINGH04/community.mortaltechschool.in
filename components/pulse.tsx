/* The small notices in the corner. They only show things that really happened. */
"use client";

import { useEffect, useRef, useState } from "react";
import type { Notice } from "@/lib/pulse";
import { Icon } from "./ui";

const STAY = 5000;
const wait = () => 18_000 + Math.random() * 27_000;
const ICONS = { learn: "check", award: "award", buy: "lock", fact: "text" } as const;

function ago(at: string) {
  const minutes = Math.max(1, Math.round((Date.now() - Date.parse(at)) / 60_000));
  const [n, unit] = minutes < 60 ? [minutes, "minute"] : minutes < 1440 ? [Math.round(minutes / 60), "hour"] : [Math.round(minutes / 1440), "day"];
  return `${n} ${unit}${n === 1 ? "" : "s"} ago`;
}

/** Small notices about what is really going on in the school. Each shows once a visit, for five seconds. Closing two of them stops the rest. */
export function PulseNotices() {
  const [notice, setNotice] = useState<(Notice & { when?: string }) | null>(null);
  const queue = useRef<Notice[] | null>(null);
  const closed = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const next = useRef<() => void>(() => {});
  const left = useRef(STAY), began = useRef(0);

  useEffect(() => {
    let alive = true;
    const later = () => { clearTimeout(timer.current); if (closed.current < 2) timer.current = setTimeout(show, wait()); };
    async function show() {
      // Never over a window that's open, and never while nobody is looking.
      if (document.hidden || document.querySelector("dialog[open]")) return later();
      if (!queue.current) {
        const reply = await fetch("/api/pulse").then((r) => r.json() as Promise<{ notices: Notice[] }>, () => null).catch(() => null);
        let had = "";
        try { had = sessionStorage.getItem("mts_seen") ?? ""; } catch { /* storage is blocked */ }
        const seen = new Set(had.split(" "));
        queue.current = (reply?.notices ?? []).filter((n) => !seen.has(n.id));
      }
      const item = queue.current.shift();
      if (!alive || !item) return;
      try { sessionStorage.setItem("mts_seen", `${sessionStorage.getItem("mts_seen") ?? ""} ${item.id}`); } catch { /* storage is blocked */ }
      setNotice({ ...item, when: item.at && ago(item.at) });
      left.current = STAY; began.current = Date.now();
      timer.current = setTimeout(hide, STAY);
    }
    const hide = () => { setNotice(null); later(); };
    next.current = hide;
    later();
    return () => { alive = false; clearTimeout(timer.current); };
  }, []);

  const pause = () => { clearTimeout(timer.current); left.current = Math.max(1200, left.current - (Date.now() - began.current)); };
  const resume = () => { began.current = Date.now(); timer.current = setTimeout(() => next.current(), left.current); };
  if (!notice) return null;
  return (
    <aside key={notice.id} aria-label="Recent activity" onMouseEnter={pause} onMouseLeave={resume} onFocus={pause} onBlur={resume}
      className="notice no-print fixed bottom-24 left-4 z-30 flex w-[min(22rem,calc(100vw-2rem))] items-start gap-3 rounded-lg border border-edge bg-surface/95 p-3.5 pr-2 shadow-[0_18px_50px_rgb(0_0_0/0.55)] backdrop-blur-md lg:bottom-5 lg:left-5">
      <span className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-[4px] border border-line bg-canvas ${notice.kind === "award" ? "text-gold" : notice.kind === "fact" ? "text-agents" : "text-ok"}`}><Icon name={ICONS[notice.kind]} className="size-4" /></span>
      <span className="min-w-0 flex-1 text-sm leading-snug"><span className="line-clamp-3">{notice.text}</span><span className="mt-1 block text-xs text-low">{notice.when ?? "From the catalogue"}</span></span>
      <button type="button" aria-label="Close" className="grid size-11 shrink-0 place-items-center rounded-md text-low hover:bg-raised hover:text-ink" onClick={() => { closed.current++; next.current(); }}><Icon name="close" className="size-4" /></button>
    </aside>
  );
}
