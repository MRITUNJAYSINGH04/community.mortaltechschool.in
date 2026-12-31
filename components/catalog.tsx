"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { facts, FORMAT_NAMES, kindName, TRACK_NAMES, type Product, type TrackId } from "@/lib/catalog";
import { Price } from "./pricing-context";
import { SearchBox, useSearch } from "./search";
import { Cover, LevelBadge, Status } from "./ui";

type Filter = "all" | "ai" | "agents" | "cyber" | "digital";
const FILTERS: [Filter, string][] = [["all", "All"], ["ai", "AI & LLMs"], ["agents", "Agentic Automation"], ["cyber", "Cybersecurity & OSINT"], ["digital", "Digital Products & PDFs"]];
const MARKS: Record<TrackId, string> = { ai: "var(--color-ai)", agents: "var(--color-agents)", hacking: "var(--color-signal)", osint: "var(--color-osint)" };

const inFilter = (p: Product, filter: Filter) =>
  filter === "all" || (filter === "digital" ? p.kind !== "course" : p.kind === "course" && (filter === "cyber" ? p.track === "hacking" || p.track === "osint" : p.track === filter));

export function Catalog({ products }: { products: Product[] }) {
  const { search, setSearch } = useSearch();
  const [filter, setFilter] = useState<Filter>("all");
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const text = (p: Product) => [p.title, p.summary, p.level, p.track ? TRACK_NAMES[p.track] : "", p.format ? FORMAT_NAMES[p.format] : "", p.kind, ...p.tools, ...p.modules.flatMap((m) => [m.title, ...m.lessons.map((l) => l.title)])].join(" ").toLowerCase();
  const shown = products.filter((p) => inFilter(p, filter) && words.every((word) => text(p).includes(word)));

  return (
    <>
      <SearchBox className="mt-7 md:hidden" />
      <div role="group" aria-label="Filter courses" className="mt-5 flex flex-wrap items-center pl-px pt-px md:mt-9">
        {FILTERS.map(([id, name]) => <button key={id} type="button" className="chip" aria-pressed={filter === id} onClick={() => setFilter(id)}>{name}<span className="ml-2 font-mono text-xs opacity-60">{products.filter((p) => inFilter(p, id)).length}</span></button>)}
      </div>
      <p role="status" className={`mt-4 text-sm text-muted ${words.length ? "" : "sr-only"}`}>{shown.length === 1 ? "1 result" : `${shown.length} results`}{words.length > 0 && <> for “{search.trim()}”</>}</p>
      <ul key={filter} className="build mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" data-still={filter === "all" ? undefined : ""}>
        {shown.map((p) => <li key={p.id} className="flex"><Card product={p} /></li>)}
      </ul>
      {shown.length === 0 && (
        <div className="panel px-6 py-12 text-center">
          <p className="font-display text-lg font-semibold">Nothing matches that</p>
          <p className="mt-1 text-muted">Try a tool, such as Burp Suite, or a topic, such as prompt injection.</p>
          <button type="button" className="btn mt-5" onClick={() => { setSearch(""); setFilter("all"); }}>Show everything</button>
        </div>
      )}
    </>
  );
}

function Card({ product: p }: { product: Product }) {
  const tools = p.tools.slice(0, p.tools.slice(0, 3).join("").length > 27 ? 2 : 3);
  return (
    <article className="card flex w-full flex-col" style={{ "--mark": p.track ? MARKS[p.track] : undefined } as CSSProperties}>
      <Cover slug={p.slug} kind={p.kind} track={p.track} thumbnail={p.thumbnail} className="border-b border-line" />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <p className="flex items-center justify-between gap-3 text-[0.8rem] text-low"><span>{p.kind === "course" && p.track ? TRACK_NAMES[p.track] : kindName(p)}</span>
          {p.waitlist ? <Status doing="DRAFTING" done="PLANNED" plain="Planned, not open yet" tone="agents" /> : p.ready && p.lessonsReady === p.lessons ? <Status doing="CHECKING" done="READY" plain="Ready to start" tone="ok" /> : null}
        </p>
        <h3 className="text-[1.25rem] leading-[1.18]"><Link href={`/courses/${p.slug}`} className="after:absolute after:inset-0 after:z-10">{p.title}</Link></h3>
        <p className="text-sm text-muted">{facts(p)}</p>
        {tools.length > 0 && (
          <ul className="flex flex-wrap gap-1.5" aria-label="Tools">
            {tools.map((t) => <li key={t} className="tag">{t}</li>)}
            {p.tools.length > tools.length && <li className="tag">+{p.tools.length - tools.length}<span className="sr-only"> more</span></li>}
          </ul>
        )}
        <div className="mt-auto flex min-h-14 items-end justify-between gap-4 pt-3"><LevelBadge level={p.level} />{p.waitlist ? <span className="text-sm font-semibold">Join the waitlist</span> : <Price product={p} className="text-xl font-semibold" />}</div>
      </div>
    </article>
  );
}
