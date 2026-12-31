"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { AI_PLAN, facts, TRACK_NAMES, type Product, type TrackId } from "@/lib/catalog";
import { INSTRUCTOR } from "@/lib/site";
import { Dialog } from "./dialog";
import { LeadForm } from "./lead-form";
import { Price } from "./pricing-context";
import { SearchBox, useSearch } from "./search";
import { Cover, LevelBadge } from "./ui";

type Filter = "all" | TrackId | "kit";
const card = "panel relative flex flex-col overflow-hidden transition-[transform,border-color] duration-200 hover:-translate-y-[3px] hover:border-edge";

export function Catalog({ products }: { products: Product[] }) {
  const { search, setSearch } = useSearch();
  const [filter, setFilter] = useState<Filter>("all");
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (text: string) => words.every((word) => text.toLowerCase().includes(word));

  const shown = products.filter((p) =>
    (filter === "all" || (filter === "kit" ? p.kind !== "course" : p.track === filter)) &&
    matches([p.title, p.summary, p.level, p.track ? TRACK_NAMES[p.track] : "", ...p.tools, ...p.modules.map((m) => m.title)].join(" ")));
  const waitlist = !products.some((p) => p.track === "ai") && (filter === "all" || filter === "ai") && matches(["AI & LLM Security", ...AI_PLAN.tools, "prompt injection"].join(" "));
  const count = shown.length + (waitlist ? 1 : 0);
  const filters: [Filter, string][] = [["all", "All"], ...(Object.entries(TRACK_NAMES) as [TrackId, string][]), ...(products.some((p) => p.kind !== "course") ? [["kit", "Toolkits"] as [Filter, string]] : [])];

  return (
    <>
      <SearchBox className="mt-7 md:hidden" />
      <div role="group" aria-label="Filter courses" className="mt-4 flex flex-wrap items-center gap-2 md:mt-8">
        {filters.map(([id, name]) => <button key={id} type="button" className="chip" aria-pressed={filter === id} onClick={() => setFilter(id)}>{name}</button>)}
      </div>
      <p role="status" className={`mt-4 text-sm text-muted ${words.length ? "" : "sr-only"}`}>{count === 1 ? "1 result" : `${count} results`}{words.length > 0 && <> for “{search.trim()}”</>}</p>
      <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((p) => <li key={p.id} className="flex"><Card product={p} /></li>)}
        {waitlist && <li className="flex"><Waitlist /></li>}
      </ul>
      {count === 0 && (
        <div className="panel px-6 py-12 text-center">
          <p className="font-display text-lg font-bold">Nothing matches that</p>
          <p className="mt-1 text-muted">Try a tool, such as Burp Suite, or a topic, such as Wi-Fi.</p>
          <button type="button" className="btn mt-5" onClick={() => { setSearch(""); setFilter("all"); }}>Show all courses</button>
        </div>
      )}
    </>
  );
}

function Card({ product: p }: { product: Product }) {
  const tools = p.tools.slice(0, p.tools.slice(0, 3).join("").length > 27 ? 2 : 3);
  return (
    <article className={`${card} w-full`}>
      <Cover slug={p.slug} kind={p.kind} track={p.track} thumbnail={p.thumbnail} className="border-b border-line" />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div>
          <h3 className="text-[1.15rem] leading-snug"><Link href={`/courses/${p.slug}`} className="after:absolute after:inset-0 after:rounded-xl">{p.title}</Link></h3>
          <p className="mt-1.5 text-[0.8rem] text-low">{INSTRUCTOR.name}, {INSTRUCTOR.brand}</p>
        </div>
        <p className="text-sm text-muted">{facts(p)}</p>
        {tools.length > 0 && (
          <ul className="flex flex-wrap gap-1.5" aria-label="Tools">
            {tools.map((t) => <li key={t} className="tag">{t}</li>)}
            {p.tools.length > tools.length && <li className="tag">+{p.tools.length - tools.length}<span className="sr-only"> more</span></li>}
          </ul>
        )}
        <div className="mt-auto flex items-center justify-between gap-4 border-t border-line pt-3.5"><LevelBadge level={p.level} /><Price product={p} className="text-xl font-semibold" /></div>
      </div>
    </article>
  );
}

function Waitlist() {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <article className={`${card} w-full`}>
      <Cover slug="ai" kind="course" track="ai" className="border-b border-line" />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <h3 className="text-[1.15rem] leading-snug">{TRACK_NAMES.ai}</h3>
        <p className="text-sm text-muted">{AI_PLAN.pitch}</p>
        <ul className="flex flex-wrap gap-1.5" aria-label="Tools">{AI_PLAN.tools.map((t) => <li key={t} className="tag">{t}</li>)}</ul>
        <div className="mt-auto flex items-center justify-between gap-4 border-t border-line pt-3.5">
          <span className="text-sm font-semibold text-ai">In development</span>
          <button type="button" className="btn btn-small after:absolute after:inset-0" onClick={() => dialog.current?.showModal()}>Join waitlist</button>
        </div>
      </div>
      <Dialog ref={dialog} title={TRACK_NAMES.ai}>
        <p className="text-muted">We&apos;re building this now. This is the plan so far:</p>
        <ul className="mb-6 mt-4 grid gap-4 text-sm">{AI_PLAN.outline.map((part) => <li key={part.title}><p className="font-semibold">{part.title}</p><p className="mt-0.5 text-muted">{part.lessons.join(", ")}</p></li>)}</ul>
        <LeadForm interest="track-ai" button="Join waitlist" done={<p>You&apos;re on the list. We&apos;ll email you when it opens.</p>} />
      </Dialog>
    </article>
  );
}
