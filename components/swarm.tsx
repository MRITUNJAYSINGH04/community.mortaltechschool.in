"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";

/** A small crew of named pointers that wander the page, stop at real parts of it and put a frame around each. Decoration only: clicks and screen readers pass straight through. */
const CREW = [
  { name: "scout", colour: "#50ffab", says: "[NODE_SYNC]" },
  { name: "proof", colour: "#cdf80a", says: "[CHECKED]" },
  { name: "archivist", colour: "#a78bfa", says: "[VAULT_READY]" },
  { name: "builder", colour: "#f4f6f5", says: "[ASSEMBLED]" },
];
const TARGETS = "main h1, main h2, main .btn, main .card, main .panel, main figure, main dl > div, main summary, main [data-piece]";
const WHERE = /^\/$|^\/courses\/|^\/dashboard$/;
const KEY = "mts_swarm";

const listeners = new Set<() => void>();
const subscribe = (tell: () => void) => { const wide = matchMedia("(min-width: 1024px) and (pointer: fine)"); listeners.add(tell); wide.addEventListener("change", tell); return () => { listeners.delete(tell); wide.removeEventListener("change", tell); }; };
/** Off unless there is a mouse and room for it. People who prefer less motion have to ask for it. */
const read = () => {
  if (!matchMedia("(min-width: 1024px) and (pointer: fine)").matches) return "none";
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { /* storage is blocked */ }
  return saved ?? (matchMedia("(prefers-reduced-motion: reduce)").matches ? "off" : "on");
};

export function Swarm() {
  const mode = useSyncExternalStore(subscribe, read, () => "none"), here = WHERE.test(usePathname());
  if (!here || mode === "none") return null;
  const flip = () => { try { localStorage.setItem(KEY, mode === "on" ? "off" : "on"); } catch { /* storage is blocked */ } listeners.forEach((tell) => tell()); };
  return (
    <>
      {mode === "on" && <Crew />}
      <button type="button" aria-pressed={mode === "on"} onClick={flip} className="no-print fixed bottom-5 right-5 z-30 flex h-9 items-center gap-2 rounded-[4px] border border-line bg-surface/80 px-3 text-[0.8rem] text-low backdrop-blur-md transition-colors hover:border-edge hover:text-ink">
        <span aria-hidden="true" className={`size-1.5 ${mode === "on" ? "bg-signal" : "bg-edge"}`} />Agent cursors {mode}
      </button>
    </>
  );
}

type Agent = { x: number; y: number; vx: number; vy: number; tx: number; ty: number; state: "moving" | "holding"; until: number; target: Element | null };

function Crew() {
  const layer = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => {
    const cursors = [...layer.current!.querySelectorAll<HTMLElement>("[data-cursor]")], frames = [...layer.current!.querySelectorAll<HTMLElement>("[data-frame]")];
    const agents: Agent[] = CREW.map((_, i) => ({ x: innerWidth * (0.62 + 0.1 * i), y: innerHeight + 40, vx: 0, vy: 0, tx: 0, ty: 0, state: "holding", until: performance.now() + 900 + i * 1300, target: null }));
    const mouse = { x: -999, y: -999 };
    let frame = 0, last = performance.now(), sleep: ReturnType<typeof setTimeout> | undefined;
    const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? "") || document.querySelector("dialog[open]") !== null;

    const release = (i: number) => { frames[i]!.style.opacity = "0"; cursors[i]!.dataset.said = ""; agents[i]!.target = null; };
    /** Heads for something on screen that nobody else is at, near enough to look like a decision. */
    function choose(i: number, now: number) {
      const a = agents[i]!;
      release(i);
      const free = [...document.querySelectorAll(TARGETS)].filter((el) => !agents.some((other) => other.target === el)).map((el) => ({ el, box: el.getBoundingClientRect() }))
        .filter(({ box }) => box.top > 70 && box.bottom < innerHeight - 10 && box.width > 40 && box.width < innerWidth * 0.75);
      if (!free.length) { a.until = now + 1800; return; }
      const { el, box } = free[Math.floor(Math.random() * free.length)]!;
      Object.assign(a, { target: el, tx: Math.min(box.right + 2, innerWidth - 130), ty: Math.min(box.bottom + 2, innerHeight - 40), state: "moving" });
    }
    function hold(i: number, now: number) {
      const a = agents[i]!, box = a.target!.getBoundingClientRect(), f = frames[i]!;
      a.state = "holding"; a.until = now + 2200 + Math.random() * 3200;
      f.style.width = `${box.width + 12}px`; f.style.height = `${box.height + 12}px`;
      f.style.transform = `translate3d(${box.left - 6}px, ${box.top - 6}px, 0)`; f.style.opacity = "1";
      cursors[i]!.dataset.said = "yes";
    }
    function tick(now: number) {
      const step = Math.min(2.5, (now - last) / 16.7), quiet = typing();
      last = now;
      let busy = false;
      agents.forEach((a, i) => {
        if (a.state === "holding") { if (now >= a.until && !quiet) choose(i, now); else return; }
        if (a.state !== "moving") return;
        busy = true;
        const dx = a.tx - a.x, dy = a.ty - a.y, far = Math.hypot(dx, dy);
        a.vx = (a.vx + dx * 0.0065 * step) * 0.87 ** step; a.vy = (a.vy + dy * 0.0065 * step) * 0.87 ** step;
        // A slight curve on the way, and a wide berth around the visitor's own pointer.
        const bend = Math.min(far, 260) * 0.00045 * (i % 2 ? 1 : -1);
        a.vx += -dy * bend * 0.02 * step; a.vy += dx * bend * 0.02 * step;
        const mx = a.x - mouse.x, my = a.y - mouse.y, near = Math.hypot(mx, my);
        if (near < 110 && near > 0) { a.vx += (mx / near) * 0.7 * step; a.vy += (my / near) * 0.7 * step; }
        a.x += a.vx * step; a.y += a.vy * step;
        cursors[i]!.style.transform = `translate3d(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px, 0)`;
        if (far < 5 && Math.hypot(a.vx, a.vy) < 0.6) hold(i, now);
        else if (near < 110 && far < 90) { a.state = "holding"; a.until = now + 1200; a.target = null; } // the visitor is already there
      });
      // Everyone is resting, so stop drawing until the next one is due.
      if (busy) frame = requestAnimationFrame(tick);
      else sleep = setTimeout(() => { last = performance.now(); frame = requestAnimationFrame(tick); }, Math.max(120, Math.min(...agents.map((a) => a.until)) - now));
    }
    const wake = () => { cancelAnimationFrame(frame); clearTimeout(sleep); if (!document.hidden) { last = performance.now(); frame = requestAnimationFrame(tick); } };
    /** What they were pointing at has moved, so let go and look again once the page is still. */
    const scrolled = () => { const now = performance.now(); agents.forEach((a, i) => { release(i); a.state = "holding"; a.until = now + 500 + i * 450; }); };
    const moved = (event: PointerEvent) => { mouse.x = event.clientX; mouse.y = event.clientY; };
    addEventListener("scroll", scrolled, { passive: true });
    addEventListener("resize", scrolled);
    addEventListener("pointermove", moved, { passive: true });
    document.addEventListener("visibilitychange", wake);
    wake();
    return () => { cancelAnimationFrame(frame); clearTimeout(sleep); removeEventListener("scroll", scrolled); removeEventListener("resize", scrolled); removeEventListener("pointermove", moved); document.removeEventListener("visibilitychange", wake); };
  }, [path]);

  return (
    <div ref={layer} aria-hidden="true" data-still className="swarm no-print pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {CREW.map(({ name, colour, says }) => (
        <div key={name} style={{ color: colour }}>
          <div data-frame className="swarm-frame" />
          <div data-cursor className="swarm-cursor">
            <svg viewBox="0 0 16 18" width="15" height="17"><path d="M1.5 1.2 14 8.6 8.2 10 5.4 15.6z" fill="currentColor" stroke="#050507" strokeWidth="1.2" /></svg>
            <span className="swarm-name"><span>{name}</span><span className="swarm-says">{says}</span></span>
          </div>
        </div>
      ))}
    </div>
  );
}
