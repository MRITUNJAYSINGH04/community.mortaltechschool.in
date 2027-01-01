/* The list of courses or products, with search and filters. */
"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { facts, FORMAT_NAMES, isOpen, kindName, TRACK_NAMES, type Product, type TrackId } from "@/lib/catalog";
import { Price } from "./pricing-context";
import { Cover, Icon, LevelBadge, Status } from "./ui";

type Filter = "all" | "cyber" | "ai";
const FILTERS: [Filter, string][] = [["all", "All"], ["cyber", "Cybersecurity"], ["ai", "AI"]];
const MARKS: Record<TrackId, string> = { ai: "var(--color-ai)", agents: "var(--color-agents)", hacking: "var(--color-signal)", cyber: "var(--color-signal)", osint: "var(--color-osint)" };
const isAi = (p: Product) => p.track === "ai" || p.track === "agents";

const inFilter = (p: Product, filter: Filter) => filter === "all" || isAi(p) === (filter === "ai");

export function Catalog({ products }: { products: Product[] }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const text = (p: Product) => [p.title, p.formerly, p.summary, p.level, p.track ? TRACK_NAMES[p.track] : "", p.format ? FORMAT_NAMES[p.format] : "", p.kind, ...p.tools, ...p.modules.flatMap((m) => [m.title, ...m.lessons.map((l) => l.title)])].join(" ").toLowerCase();
  const shown = products.filter((p) => inFilter(p, filter) && words.every((word) => text(p).includes(word)));
  const groups: [string, string, Product[]][] = [
    ["Open now", "Start today.", shown.filter(isOpen)],
    ["Opening soon", "Read what each one covers. Leave your email on its page and we'll write once, when it opens.", shown.filter((p) => !isOpen(p))],
  ];
  const changed = filter !== "all" || words.length > 0;

  return (
    <>
      {products.length > 3 && <div className="flex flex-wrap items-center justify-between gap-4">
        {products.some(isAi) && !products.every(isAi) && <div role="group" aria-label="Filter" className="flex flex-wrap items-center pl-px pt-px">
          {FILTERS.map(([id, name]) => <button key={id} type="button" className="chip" aria-pressed={filter === id} onClick={() => setFilter(id)}>{name}<span className="ml-2 font-mono text-xs opacity-60">{products.filter((p) => inFilter(p, id)).length}</span></button>)}
        </div>}
        <form role="search" className="relative w-full sm:w-80" onSubmit={(e) => e.preventDefault()}>
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-low" />
          <input type="search" aria-label="Search" placeholder="Search a topic or tool" maxLength={80} autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} className="field pl-10" />
        </form>
      </div>}
      <p role="status" className={`mt-4 text-sm text-muted ${words.length ? "" : "sr-only"}`}>{shown.length === 1 ? "1 result" : `${shown.length} results`}{words.length > 0 && <> for “{search.trim()}”</>}</p>
      {groups.map(([title, note, list]) => list.length > 0 && (
        <section key={title} className="mt-10">
          <h2 className="text-[1.6rem]">{title}</h2>
          <p className="mb-6 mt-1 text-muted">{note}</p>
          <ul key={filter} className="grid grid-cols-1 gap-4 sm:gap-6 sm:grid-cols-2 lg:grid-cols-3" data-still={changed ? "" : undefined}>{list.map((p) => <li key={p.id} className="flex"><Card product={p} /></li>)}</ul>
        </section>
      ))}
      {shown.length === 0 && (
        <div className="panel mt-8 px-6 py-12 text-center">
          <p className="font-display text-lg font-semibold">Nothing matches that</p>
          <p className="mt-1 text-muted">Try a tool, such as Burp Suite, or a topic, such as prompt injection.</p>
          <button type="button" className="btn mt-5" onClick={() => { setSearch(""); setFilter("all"); }}>Show everything</button>
        </div>
      )}
    </>
  );
}

/** On a phone, a course that isn't open yet gets a short row with a small picture, so what is open stays the biggest thing on the page. */
function Card({ product: p }: { product: Product }) {
  const row = !isOpen(p);
  return (
    <article className={`card flex w-full ${row ? "sm:flex-col" : "flex-col"}`} style={{ "--mark": p.track ? MARKS[p.track] : undefined } as CSSProperties}>
      <Cover slug={p.slug} kind={p.kind} track={p.track} thumbnail={p.thumbnail} className={`border-line ${row ? "max-sm:!aspect-auto max-sm:!w-28 max-sm:shrink-0 max-sm:border-r sm:border-b" : "border-b"}`} />
      <div className={`flex min-w-0 flex-1 flex-col ${row ? "gap-1.5 p-4 sm:gap-3 sm:p-5" : "gap-3 p-5"}`}>
        <p className="text-[0.85rem] text-low">{p.kind === "course" && p.track ? TRACK_NAMES[p.track] : kindName(p)}</p>
        <h3 className={`leading-[1.18] ${row ? "text-[1.08rem] sm:text-[1.25rem]" : "text-[1.25rem]"}`}><Link href={`/courses/${p.slug}`} className="after:absolute after:inset-0 after:z-10">{p.title}</Link></h3>
        <p className="text-sm text-muted">{facts(p)}</p>
        <div className={`mt-auto flex items-end justify-between ${row ? "flex-wrap gap-x-4 gap-y-1 pt-1.5 sm:min-h-12 sm:pt-3" : "min-h-12 gap-4 pt-3"}`}><LevelBadge level={p.level} />{isOpen(p) ? <Price product={p} className="text-xl font-semibold" /> : <Status tone="agents">Opening soon</Status>}</div>
      </div>
    </article>
  );
}
