"use client";

import { useState } from "react";
import { kindName, plural } from "@/lib/catalog";
import { FALLBACK_RATES, format, priceIn, regionFor } from "@/lib/pricing";
import type { EditorProduct } from "@/lib/store";
import { Faq } from "../faq";
import { Markdown } from "../markdown";
import { CheckItem, Cover } from "../ui";
import { showable } from "./picture";
import { baseOf } from "./price-fields";

/** The page as visitors in India will see it, drawn from what is being typed. */
export function ProductPreview({ product: p }: { product: EditorProduct }) {
  const [phone, setPhone] = useState(true);
  const india = regionFor("IN"), rupees = (full: boolean) => format(priceIn(baseOf(p), india, "INR", FALLBACK_RATES, full), "INR");
  const free = p.priceInr === 0, header = showable(p.page.header), lessons = p.modules.reduce((n, m) => n + m.lessons.length, 0);
  return (
    <aside aria-label="Preview" className="xl:sticky xl:top-56">
      <div className="mb-3 flex items-center justify-between"><p className="font-semibold">Preview</p>
        <div className="flex gap-1" role="group" aria-label="Preview size">{([[true, "Phone"], [false, "Computer"]] as const).map(([value, name]) => <button key={name} type="button" aria-pressed={phone === value} className="rounded-md px-3 py-1.5 text-sm text-muted hover:text-ink aria-pressed:bg-raised aria-pressed:text-ink" onClick={() => setPhone(value)}>{name}</button>)}</div>
      </div>
      <div className={`thin-scroll mx-auto max-h-[calc(100dvh-17rem)] min-h-80 overflow-y-auto border border-edge bg-canvas ${phone ? "max-w-[22rem] rounded-2xl" : "rounded-md"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the address can be on any host */}
        {header && <img src={header} alt="" className="max-h-40 w-full object-cover" />}
        <div className={`grid gap-5 p-5 ${phone ? "" : "sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]"}`}>
          <div className="min-w-0"><p className="text-xs text-low">{kindName(p)}</p><p className="mt-1 font-display text-xl font-semibold leading-tight">{p.title || "Untitled"}</p><p className="mt-2 text-sm text-muted">{p.summary}</p></div>
          <div className="min-w-0 self-start overflow-hidden rounded-md border border-line bg-raised">
            <Cover slug={p.slug} kind={p.kind} track={p.track} thumbnail={showable(p.thumbnail)} />
            <div className="p-4">{p.waitlist ? <p className="font-semibold">Planned, not open yet</p> : <p className="font-display text-xl font-semibold">{free ? "Free" : rupees(false)}{!free && p.saleInr ? <s className="ml-2 text-sm font-normal text-low">{rupees(true)}</s> : null}</p>}<span className="btn btn-main btn-small mt-3 w-full">{p.page.button || (p.waitlist ? "Join the waitlist" : free ? "Start free" : "Buy now")}</span></div>
          </div>
        </div>
        <div className="grid gap-6 px-5 pb-7 text-sm">
          {p.outcomes.length > 0 && <div><p className="mb-3 font-display text-base font-semibold">{p.kind === "course" ? "What you'll learn" : "What it's for"}</p><ul className="grid gap-2">{p.outcomes.map((o, i) => <CheckItem key={i}>{o}</CheckItem>)}</ul></div>}
          {p.page.body && <Markdown text={p.page.body} />}
          {p.modules.length > 0 && <div><p className="mb-3 font-display text-base font-semibold">{p.kind === "course" ? "Syllabus" : "What's inside"}</p><ol className="border border-line bg-surface">{p.modules.map((m, i) => <li key={m.id ?? i} className="flex gap-3 border-b border-line px-4 py-3 last:border-0"><span className="font-mono text-low">{i + 1}</span><span className="min-w-0 flex-1">{m.title}</span><span className="text-low">{m.lessons.length}</span></li>)}</ol><p className="mt-2 text-low">{plural(lessons, p.kind === "course" ? "lesson" : "item")} in all</p></div>}
          {p.page.faq && p.page.faq.length > 0 && <div><p className="mb-3 font-display text-base font-semibold">Questions and answers</p><Faq items={p.page.faq} /></div>}
        </div>
      </div>
    </aside>
  );
}
