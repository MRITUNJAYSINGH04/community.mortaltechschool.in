"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const STEP = 35, LENGTH = 420, MOST = 24;
/** The pieces a page is made of. Anything inside one of these moves with it. */
const PIECES = "h1,h2,h3,p,ul>li,ol>li,dl>div,form,figure,video,table,hr,.card,.panel,.btn,.chip,.tag,.status,[data-piece]";

/**
 * Swayam Rebuild: puts each part of the page together as you reach it, one piece every 35 ms.
 *
 * What you see first is assembled by CSS (see .build in globals.css), so it doesn't wait for this. Here we only watch what is still below the window.
 * Nothing is ever hidden while it waits: a piece starts moving at the moment it comes into view, so if this fails the page is simply there.
 */
export function SwayamRebuildEngine() {
  const path = usePathname();
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const seen = new WeakSet<Element>();
    const watcher = new IntersectionObserver((entries) => {
      const arrived = entries.filter((e) => e.isIntersecting && !seen.has(e.target)).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);
      arrived.forEach(({ target }, i) => {
        seen.add(target);
        watcher.unobserve(target);
        target.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: LENGTH, delay: Math.min(i, MOST) * STEP, easing: "cubic-bezier(0.2, 0.75, 0.25, 1)", fill: "backwards" });
      });
    });

    const watch = (root: ParentNode) => {
      for (const piece of root.querySelectorAll(PIECES)) {
        if (seen.has(piece) || piece.closest("dialog,[data-still]") || piece.parentElement?.closest(PIECES)) continue;
        if (piece.getBoundingClientRect().top > innerHeight) watcher.observe(piece);
        else seen.add(piece);
      }
    };
    const start = requestAnimationFrame(() => watch(document));
    // Parts that arrive later, such as a list still loading from the database.
    const changes = new MutationObserver((list) => {
      for (const change of list) for (const node of change.addedNodes) if (node instanceof HTMLElement && node.childElementCount > 2) watch(node);
    });
    changes.observe(document.body, { childList: true, subtree: true });
    return () => { cancelAnimationFrame(start); watcher.disconnect(); changes.disconnect(); };
  }, [path]);
  return null;
}
