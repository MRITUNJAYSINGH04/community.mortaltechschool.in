/* The small coloured cursors that put a page together as it opens. Switched on or off under Appearance. */
"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

/** The pieces a page is made of. Anything inside one of these moves with it. */
const PIECES = "h1,h2,h3,p,ul>li,ol>li,dl>div,form,figure,video,table,hr,.card,.panel,.btn,.chip,.tag,.status,[data-piece]";
/** Pages where the cursors do the building: the main ones, and every page people open from a link we share, such as /links, a payment link or a certificate. Everywhere else the pieces simply rise into place. */
const SHOWN_ON = /^\/$|^\/(courses|products|p|pay|verify)(\/|$)|^\/(community|links)$|^\/(?!(admin|learn|groups|offer|go|auth)\/)[a-z0-9-]+\/[a-z0-9-]+$/;
const COLOURS = ["#ffb454", "#7dd3fc", "#50ffab", "#f9a8d4", "#a78bfa", "#cdf80a", "#fda4af", "#5eead4", "#fde68a"];
/** One piece takes `job`. The cursor spends the first `fetch` of it getting there, while the piece is still out of sight. Nobody waits longer than `latest` for a piece to start. */
const OPENING = { job: 640, step: 45, latest: 1000, fetch: 0.4 }, SCROLLING = { job: 480, step: 25, latest: 260, fetch: 0.15 };
const REST = 500;
const EASE = "cubic-bezier(0.3, 0.7, 0.2, 1)";

const at = (x: number, y: number) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
const rise = (piece: Element, delay: number) => piece.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 420, delay, easing: EASE, fill: "backwards" });

/** Set by the admin under Appearance. `speed` 2 is twice as fast. */
type Motion = { cursors: boolean; speed: number; count: number };
type Hand = { el: Element; x: number; y: number; free: number; here: boolean };

/** Small cursors that fetch each piece of the page, drop it in place, then leave. They live on the page, not the window, so scrolling doesn't pull them away from their work. */
function makeCrew(layer: HTMLElement, { count, speed }: Motion) {
  const hands: Hand[] = [...layer.querySelectorAll("[data-hand]")].slice(0, innerWidth < 768 ? Math.min(4, count) : count).map((el) => ({ el, x: 0, y: 0, free: 0, here: false }));
  let leaving: ReturnType<typeof setTimeout> | undefined;

  function leave() {
    for (const h of hands) {
      if (!h.here) continue;
      const x = h.x + (h.x > innerWidth / 2 ? 90 : -90);
      h.el.animate([{ transform: at(h.x, h.y), opacity: 1 }, { transform: at(x, h.y + 120), opacity: 0 }], { duration: 420, easing: "ease-in", fill: "forwards" });
      h.here = false;
    }
  }

  return {
    build(pieces: { piece: Element; box: DOMRect }[], pace: typeof OPENING) {
      const { fetch } = pace, job = pace.job / speed, step = pace.step / speed, latest = pace.latest / speed;
      const now = performance.now();
      clearTimeout(leaving);
      let last = now;
      pieces.forEach(({ piece, box }, i) => {
        const hand = hands.reduce((a, b) => (b.free < a.free ? b : a));
        const start = Math.max(hand.free, now + i * step);
        if (start - now > latest) return void rise(piece, latest + (i % 6) * step);

        const x = box.left + scrollX, y = box.top + scrollY, side = i % 2 ? 1 : -1;
        const dx = side * (50 + Math.random() * 90), dy = 40 + Math.random() * 70;
        const corner = { x: x + box.width, y: y + box.height };
        if (!hand.here) { hand.x = side > 0 ? scrollX + innerWidth - 40 : scrollX + 20; hand.y = scrollY + innerHeight * (0.3 + Math.random() * 0.6); }
        const timing: KeyframeAnimationOptions = { duration: job, delay: start - now, easing: "linear", fill: "backwards" };

        // To the piece, then back with it.
        hand.el.animate([
          { transform: at(hand.x, hand.y), opacity: hand.here ? 1 : 0, easing: "ease-in-out" },
          { transform: at(corner.x + dx, corner.y + dy), opacity: 1, offset: fetch, easing: EASE },
          { transform: at(corner.x, corner.y), opacity: 1 },
        ], { ...timing, fill: "both" });

        const frame = document.createElement("div");
        frame.className = "build-frame";
        Object.assign(frame.style, { width: `${box.width}px`, height: `${box.height}px` });
        layer.append(frame);
        frame.animate([
          { transform: at(x + dx, y + dy), opacity: 0, offset: 0 }, { transform: at(x + dx, y + dy), opacity: 0, offset: fetch * 0.75 },
          { transform: at(x + dx, y + dy), opacity: 1, offset: fetch, easing: EASE }, { transform: at(x, y), opacity: 1, offset: 0.9 }, { transform: at(x, y), opacity: 0 },
        ], { ...timing, fill: "both" }).finished.then(() => frame.remove(), () => frame.remove());

        piece.animate([
          { transform: at(dx, dy), opacity: 0 }, { transform: at(dx, dy), opacity: 0, offset: fetch, easing: EASE },
          { opacity: 0.6, offset: fetch + 0.3 }, { transform: at(0, 0), opacity: 1 },
        ], timing);

        Object.assign(hand, { ...corner, free: start + job, here: true });
        last = Math.max(last, hand.free);
      });
      leaving = setTimeout(leave, last - now + REST / speed);
    },
    stop() { clearTimeout(leaving); for (const h of hands) { h.el.getAnimations().forEach((a) => a.cancel()); } layer.querySelectorAll(".build-frame").forEach((f) => f.remove()); },
  };
}

/**
 * Puts each page together piece by piece, the first time you see it, and each section as you reach it.
 *
 * On the first load the page is held back by CSS for at most a second (see `hold` in globals.css), so it doesn't flash before the cursors arrive. If this script is late or fails, the page is simply there.
 * Nothing further down is ever hidden while it waits: a piece starts moving at the moment it comes into view.
 */
export function BuildEngine({ cursors, speed, count }: Motion) {
  const path = usePathname();
  const layer = useRef<HTMLDivElement>(null);
  const built = useRef(new Set<string>());

  useLayoutEffect(() => {
    const root = document.documentElement, main = document.querySelector("main");
    const appeared = root.dataset.built === undefined && main !== null && getComputedStyle(main).opacity === "1";
    root.dataset.built = "";
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;

    const crew = cursors && SHOWN_ON.test(path) && !built.current.has(path) ? makeCrew(layer.current!, { cursors, speed, count }) : null;
    const seen = new WeakSet<Element>();
    function assemble(pieces: Element[], pace = SCROLLING) {
      const placed = pieces.map((piece) => ({ piece, box: piece.getBoundingClientRect() })).filter(({ box }) => box.width > 0)
        .sort((a, b) => a.box.top - b.box.top || a.box.left - b.box.left);
      if (crew) crew.build(placed, pace);
      else placed.forEach(({ piece }, i) => rise(piece, Math.min(i, 20) * 35));
    }
    const watcher = new IntersectionObserver((entries) => {
      const arrived = entries.filter((e) => e.isIntersecting && !seen.has(e.target)).map((e) => e.target);
      for (const piece of arrived) { seen.add(piece); watcher.unobserve(piece); }
      if (arrived.length) assemble(arrived);
    });
    const watch = (from: ParentNode, now = false) => {
      const first: Element[] = [];
      for (const piece of from.querySelectorAll(PIECES)) {
        if (seen.has(piece) || piece.closest("dialog,header,[data-still]") || piece.parentElement?.closest(PIECES)) continue;
        if (piece.getBoundingClientRect().top > innerHeight) watcher.observe(piece);
        else { seen.add(piece); first.push(piece); }
      }
      if (now && first.length) assemble(first, OPENING);
    };
    watch(document, SHOWN_ON.test(path) && !appeared);
    const noted = setTimeout(() => built.current.add(path), 900);
    // Parts that arrive later, such as a list still loading from the database.
    const changes = new MutationObserver((list) => {
      for (const change of list) for (const node of change.addedNodes) if (node instanceof HTMLElement && node.childElementCount > 2) watch(node);
    });
    changes.observe(document.body, { childList: true, subtree: true });
    return () => { clearTimeout(noted); watcher.disconnect(); changes.disconnect(); crew?.stop(); };
  }, [path, cursors, speed, count]);

  return (
    <div ref={layer} aria-hidden="true" data-still className="build-layer no-print">
      {COLOURS.map((colour) => <svg key={colour} data-hand viewBox="0 0 16 18" className="build-hand"><path d="M1.5 1.2 14 8.6 8.2 10 5.4 15.6z" fill={colour} stroke="#050507" strokeWidth="1.2" /></svg>)}
    </div>
  );
}
