/* Admin: shows a product's page while it is being edited. */
"use client";

import { useState, type ReactNode } from "react";
import { kindName, LESSON_NAMES, plural, shows } from "@/lib/catalog";
import { parseVideo } from "@/lib/links";
import { FALLBACK_RATES, format, priceIn, regionFor } from "@/lib/pricing";
import type { EditorProduct } from "@/lib/store";
import { Faq } from "../faq";
import { Markdown } from "../markdown";
import { coloured } from "../product-parts";
import { PromoVideo } from "../promo-video";
import { titled, ToolList } from "../tool-list";
import { CheckItem, Cover, Progress } from "../ui";
import { showable } from "./picture";
import { baseOf } from "./price-fields";

const VIEWS = ["Sales page", "Student dashboard", "Course view"] as const;
const Head = ({ children }: { children: ReactNode }) => <p className="mb-3 font-display text-base font-semibold">{children}</p>;

/** The page as visitors in India will see it, drawn from what is being typed. */
export function ProductPreview({ product: p, others }: { product: EditorProduct; others: { id: string; title: string }[] }) {
  const [phone, setPhone] = useState(true), [view, setView] = useState<(typeof VIEWS)[number]>("Sales page");
  const views = p.kind === "course" ? VIEWS : VIEWS.slice(0, 2);
  return (
    <aside aria-label="Preview" className="xl:sticky xl:top-56">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <select aria-label="What to preview" className="field !min-h-9 w-auto !py-1 text-sm font-semibold" value={view} onChange={(e) => setView(e.target.value as typeof view)}>{views.map((v) => <option key={v}>{v}</option>)}</select>
        <div className="flex gap-1" role="group" aria-label="Preview size">{([[true, "Phone"], [false, "Computer"]] as const).map(([value, name]) => <button key={name} type="button" aria-pressed={phone === value} className="rounded-md px-3 py-1.5 text-sm text-muted hover:text-ink aria-pressed:bg-raised aria-pressed:text-ink" onClick={() => setPhone(value)}>{name}</button>)}</div>
      </div>
      <div style={coloured(p)} className={`thin-scroll mx-auto max-h-[calc(100dvh-17rem)] min-h-80 overflow-y-auto border border-edge bg-canvas ${phone ? "max-w-[22rem] rounded-2xl" : "rounded-md"}`}>
        {view === "Sales page" ? <Sales p={p} phone={phone} others={others} /> : view === "Student dashboard" ? <Dashboard p={p} /> : <Room p={p} />}
      </div>
    </aside>
  );
}

function Sales({ p, phone, others }: { p: EditorProduct; phone: boolean; others: { id: string; title: string }[] }) {
  const { page } = p, india = regionFor("IN"), rupees = (full: boolean) => format(priceIn(baseOf(p), india, "INR", FALLBACK_RATES, full), "INR");
  const free = p.priceInr === 0, header = showable(page.header), lessons = p.modules.reduce((n, m) => n + m.lessons.length, 0), course = p.kind === "course", video = parseVideo(page.video ?? "");
  const more = others.filter((o) => page.more?.includes(o.id));
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- the address can be on any host */}
      {header && <img src={header} alt="" className="max-h-40 w-full object-cover" />}
      <div className={`grid gap-5 p-5 ${phone ? "" : "sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]"}`}>
        <div className="min-w-0"><p className="text-xs text-low">{kindName(p)}</p><p className="mt-1 font-display text-xl font-semibold leading-tight">{p.title || "Untitled"}</p><p className="mt-2 text-sm text-muted">{p.summary}</p></div>
        <div className="min-w-0 self-start overflow-hidden rounded-md border border-line bg-raised">
          {video ? <PromoVideo video={video} title="Cover video" /> : <Cover slug={p.slug} kind={p.kind} track={p.track} thumbnail={showable(p.thumbnail)} />}
          <div className="p-4">{p.waitlist ? <p className="font-semibold">Planned, not open yet</p> : <p className="font-display text-xl font-semibold">{free ? "Free" : <>{page.anyPrice && <span className="text-sm font-normal text-low">From </span>}{rupees(false)}</>}{!free && p.saleInr ? <s className="ml-2 text-sm font-normal text-low">{rupees(true)}</s> : null}</p>}<span className="btn btn-main btn-small mt-3 w-full">{page.button || (p.waitlist ? "Join the waitlist" : free ? "Enrol for free" : "Enrol now")}</span></div>
        </div>
      </div>
      <div className="grid gap-6 px-5 pb-7 text-sm">
        {shows(p, "highlights") && course && lessons > 0 && <p className="text-muted">{plural(p.modules.length, "module")}, {plural(lessons, "lesson")}{!page.noCertificate && ", certificate"}</p>}
        {shows(p, "benefits") && p.outcomes.length > 0 && <div><Head>{course ? "What you'll learn" : "What it's for"}</Head><div className="[&_ul]:!grid-cols-1"><ToolList tools={p.outcomes.map(titled)} /></div></div>}
        {page.body && <Markdown text={page.body} />}
        {shows(p, "tools") && p.tools.length > 0 && <div><Head>{"Tools you'll use"}</Head><p className="text-muted">{p.tools.join(", ")}</p></div>}
        {shows(p, "skills") && page.skills && page.skills.length > 0 && <div><Head>What you will be able to do</Head><ul className="grid gap-2">{page.skills.map((s, i) => <CheckItem key={i}>{s}</CheckItem>)}</ul></div>}
        {p.modules.length > 0 && <div><Head>{course ? "Syllabus" : "What's inside"}</Head><ol className="border border-line bg-surface">{p.modules.map((m, i) => <li key={m.id ?? i} className="flex gap-3 border-b border-line px-4 py-3 last:border-0"><span className="font-mono text-low">{i + 1}</span><span className="min-w-0 flex-1">{m.title}</span><span className="text-low">{m.lessons.length}</span></li>)}</ol><p className="mt-2 text-low">{plural(lessons, course ? "lesson" : "item")} in all</p></div>}
        {/* eslint-disable-next-line @next/next/no-img-element -- the address can be on any host */}
        {shows(p, "gallery") && page.gallery && page.gallery.length > 0 && <div className="grid grid-cols-2 gap-2">{page.gallery.map((url, i) => <img key={i} src={showable(url)} alt="" className="w-full rounded border border-line" />)}</div>}
        {shows(p, "faq") && page.faq && page.faq.length > 0 && <div><Head>Questions and answers</Head><Faq items={page.faq} /></div>}
        {shows(p, "more") && more.length > 0 && <div><Head>You may also like</Head><ul className="grid gap-2">{more.map((m) => <li key={m.id} className="panel p-3">{m.title}</li>)}</ul></div>}
      </div>
    </>
  );
}

const Dashboard = ({ p }: { p: EditorProduct }) => (
  <div className="grid gap-5 p-5"><p className="font-display text-xl font-semibold">My learning</p>
    <div className="overflow-hidden rounded-md border border-line bg-surface"><Cover slug={p.slug} kind={p.kind} track={p.track} thumbnail={showable(p.thumbnail)} /><div className="grid gap-3 p-4"><p className="font-semibold">{p.title}</p>{p.kind === "course" && <Progress done={0} total={p.modules.reduce((n, m) => n + m.lessons.length, 0)} label={p.title} />}<span className="btn btn-main btn-small">{p.kind === "course" ? "Start" : "Open"}</span></div></div>
    {p.kind === "course" && !p.page.noCertificate && <p className="text-sm text-muted">The certificate opens after {p.passPercent}% of the lessons.</p>}
  </div>
);

const Room = ({ p }: { p: EditorProduct }) => (
  <div><Cover slug={p.slug} kind={p.kind} track={p.track} thumbnail={showable(p.thumbnail)} />
    <div className="p-5"><p className="font-semibold">{p.modules[0]?.lessons[0]?.title || "The first lesson"}</p><p className="mb-3 mt-6 font-display text-base font-semibold">Course content</p>
      {p.modules.length === 0 && <p className="text-sm text-muted">No lessons yet.</p>}
      <ol className="border border-line bg-surface text-sm">{p.modules.map((m, i) => <li key={m.id ?? i} className="border-b border-line last:border-0"><details open={i === 0}><summary className="px-4 py-3 font-semibold">{i + 1}. {m.title}</summary><ul className="pb-2">{m.lessons.slice(0, 40).map((l, n) => <li key={l.id ?? n} className="flex gap-3 px-4 py-1.5 text-muted"><span className="min-w-0 flex-1">{l.title}</span><span className="text-low">{LESSON_NAMES[l.kind]}</span></li>)}</ul></details></li>)}</ol>
    </div>
  </div>
);
