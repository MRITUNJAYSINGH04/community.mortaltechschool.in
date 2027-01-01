/* The menu button and list on phones. */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./ui";

/** The menu on a phone: one button in the header that opens the site's main links under it. Wider screens show the links in the header itself. */
export function PhoneMenu({ links }: { links: { label: string; href: string }[] }) {
  const path = usePathname(), box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  // Escape, or a tap anywhere else, closes it.
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const tap = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    addEventListener("keydown", key); addEventListener("pointerdown", tap);
    return () => { removeEventListener("keydown", key); removeEventListener("pointerdown", tap); };
  }, [open]);

  return (
    <div ref={box} className="-mr-2.5 md:hidden">
      <button type="button" aria-expanded={open} aria-controls="phone-menu" aria-label={open ? "Close the menu" : "Open the menu"} onClick={() => setOpen(!open)} className="grid size-11 place-items-center rounded-md text-ink hover:bg-raised"><Icon name={open ? "close" : "menu"} className="size-6" /></button>
      <ul id="phone-menu" hidden={!open} className="fade absolute inset-x-0 top-full max-h-[calc(100dvh-4.25rem)] overflow-y-auto border-b border-line bg-canvas shadow-2xl">
        {links.map(({ label, href }) => (
          <li key={href + label} className="border-t border-line first:border-0"><Link href={href} onClick={() => setOpen(false)} aria-current={path === href ? "page" : undefined} className="flex min-h-[3.25rem] items-center justify-between border-l-2 border-transparent px-5 font-medium text-muted hover:bg-raised hover:text-ink aria-[current]:border-signal aria-[current]:text-ink">{label}<Icon name="chevron" className="size-4 -rotate-90 text-low" /></Link></li>
        ))}
      </ul>
    </div>
  );
}
