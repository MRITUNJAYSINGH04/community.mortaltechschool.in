"use client";

import Link from "next/link";
import { useEffect, useState, type ChangeEvent } from "react";
import { FORMAT_NAMES, kindName, LEVELS, TRACK_NAMES, type Format, type Level, type TrackId } from "@/lib/catalog";
import { driveLink, videoLink } from "@/lib/links";
import { FALLBACK_RATES, format, priceIn } from "@/lib/pricing";
import { uploadPicture } from "@/lib/picture";
import { send } from "@/lib/send";
import type { EditorProduct } from "@/lib/store";
import { Cover } from "../ui";
import { Curriculum } from "./curriculum";
import { Files, Lines, Money, Text } from "./fields";

export type Change = (edit: (draft: EditorProduct) => void) => void;

/** The server stores bare IDs. Show them as links again, because links are what you paste in. */
function withLinks(product: EditorProduct): EditorProduct {
  const files = (list: EditorProduct["files"]) => list.map((f) => ({ ...f, link: f.link.startsWith("https://") ? f.link : driveLink(f.link) }));
  return {
    ...product, files: files(product.files),
    modules: product.modules.map((m) => ({ ...m, lessons: m.lessons.map((l) => ({ ...l, video: videoLink(l.video), files: files(l.files) })) })),
  };
}

export function ProductEditor({ initial, others }: { initial: EditorProduct; others: { id: string; title: string }[] }) {
  const [product, setProduct] = useState(() => withLinks(initial));
  const [live, setLive] = useState({ slug: initial.slug, published: initial.published });
  const [tab, setTab] = useState("first");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);

  const change: Change = (edit) => {
    setProduct((current) => {
      const draft = structuredClone(current);
      edit(draft);
      return draft;
    });
    setDirty(true);
    setMessage(null);
  };

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function save() {
    setBusy(true);
    const { id, ...body } = product;
    const reply = await send<EditorProduct>(`/api/admin/products/${id}`, body, "PUT");
    setBusy(false);
    if (!reply.ok) return setMessage({ text: reply.message, bad: true });
    setProduct(withLinks(reply.data));
    setLive({ slug: reply.data.slug, published: reply.data.published });
    setDirty(false);
    setMessage(null);
  }

  const isBundle = product.kind === "bundle";
  const tabs = [["first", isBundle ? "Contents" : product.kind === "course" ? "Curriculum" : "What's inside"], ["details", "Details"], ["price", "Pricing"], ...(isBundle ? [] : [["files", "Files and links"]])] as [string, string][];
  const base = { INR: product.priceInr, USD: product.priceUsd, ppp: product.pricePpp, saleINR: product.saleInr, saleUSD: product.saleUsd };
  const free = product.priceInr === 0 && product.priceUsd === 0;

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const picture = event.target.files?.[0];
    event.target.value = "";
    if (!picture) return;
    setBusy(true);
    const result = await uploadPicture(picture);
    setBusy(false);
    if ("url" in result) change((d) => { d.thumbnail = result.url; }); else setMessage({ text: result.problem, bad: true });
  }

  return (
    <>
      <div className="sticky top-0 z-20 -mx-5 -mt-7 bg-canvas px-5 pt-7 max-lg:top-[7.25rem] lg:-mx-9 lg:px-9">
        <p className="text-sm text-low"><Link href={product.kind === "course" ? "/admin/courses" : "/admin/products"} className="hover:text-ink" onClick={(e) => dirty && !confirm("Leave without saving your changes?") && e.preventDefault()}>{product.kind === "course" ? "Courses" : "Digital products"}</Link> / {product.kind === "course" ? product.title || "Untitled" : kindName(product)}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-3">
          <h1 className="min-w-0 flex-1 basis-72 text-[1.5rem] sm:text-[1.7rem]">{product.title || "Untitled"}</h1>
          <span role="status" className={`text-sm ${dirty ? "text-warn" : "text-low"}`}>{busy ? "Saving…" : dirty ? "Unsaved changes" : "All changes saved"}</span>
          {live.published && <a href={`/courses/${live.slug}`} target="_blank" rel="noreferrer" className="btn btn-small">See as a visitor</a>}
          <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-4 accent-signal" checked={product.published} onChange={(e) => change((d) => { d.published = e.target.checked; })} />Published</label>
          <button type="button" className="btn btn-small btn-main px-5" disabled={busy || !dirty} onClick={save}>Save</button>
        </div>
        {message && <p role="alert" className="mt-3 border-l-2 border-warn pl-3 text-sm">{message.text}</p>}
        <div role="tablist" aria-label="Product" className="tabs mt-3">
          {tabs.map(([id, name]) => <button key={id} type="button" role="tab" id={`tab-${id}`} aria-controls="editor" aria-selected={tab === id} className="tab" onClick={() => setTab(id)}>{name}</button>)}
        </div>
      </div>

      <div role="tabpanel" id="editor" aria-labelledby={`tab-${tab}`} className="pt-6">
        {tab === "first" && (isBundle ? (
          <ul className="panel max-w-2xl divide-y divide-line">
            {others.map((o) => (
              <li key={o.id}><label className="flex min-h-12 cursor-pointer items-center gap-3 px-5 py-2 hover:bg-raised"><input type="checkbox" className="size-4 accent-signal" checked={product.includes.includes(o.id)}
                onChange={(e) => change((d) => { d.includes = e.target.checked ? [...d.includes, o.id] : d.includes.filter((id) => id !== o.id); })} />{o.title}</label></li>
            ))}
          </ul>
        ) : <Curriculum product={product} change={change} />)}

        {tab === "details" && (
          <div className="grid max-w-4xl items-start gap-x-5 gap-y-5 sm:grid-cols-2">
            <Text label="Title" value={product.title} onChange={(v) => change((d) => { d.title = v; })} />
            <Text label="Web address" value={product.slug} onChange={(v) => change((d) => { d.slug = v; })} note={`/courses/${product.slug}. Changing it breaks links you have already shared.`} />
            <label className="sm:col-span-2"><span className="label">Subtitle</span><textarea rows={3} maxLength={600} className="field" value={product.summary} onChange={(e) => change((d) => { d.summary = e.target.value; })} /></label>
            <label><span className="label">Type</span>
              <select className="field" value={product.kind} onChange={(e) => change((d) => { d.kind = e.target.value as EditorProduct["kind"]; })}>
                <option value="course">Course</option><option value="toolkit">Digital product</option><option value="bundle">Bundle</option>
              </select></label>
            {product.kind === "toolkit" && (
              <label><span className="label">What kind of product</span>
                <select className="field" value={product.format ?? "vault"} onChange={(e) => change((d) => { d.format = e.target.value as Format; })}>{Object.entries(FORMAT_NAMES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
            )}
            <label><span className="label">Category</span>
              <select className="field" value={product.track ?? ""} onChange={(e) => change((d) => { d.track = (e.target.value || null) as TrackId | null; })}>
                <option value="">None</option>{Object.entries(TRACK_NAMES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select></label>
            <label><span className="label">Level</span>
              <select className="field" value={product.level} onChange={(e) => change((d) => { d.level = e.target.value as Level; })}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></label>
            {product.kind === "course" && (
              <label><span className="label">Certificate pass mark (%)</span><input className="field font-mono" type="number" min={1} max={100} step={1} value={product.passPercent || ""} onChange={(e) => change((d) => { d.passPercent = Number(e.target.value); })} />
                <span className="mt-1 block text-sm text-low">The share of lessons a student finishes to get the certificate. People who already have one keep it.</span></label>
            )}
            <label className="flex cursor-pointer gap-3 self-center"><input type="checkbox" className="mt-1 size-4 shrink-0 accent-signal" checked={product.featured} onChange={(e) => change((d) => { d.featured = e.target.checked; })} /><span>Featured<span className="block text-sm text-muted">Shows it on the home page. Up to six show.</span></span></label>
            <Text label="Earlier name (optional)" value={product.formerly} onChange={(v) => change((d) => { d.formerly = v; })} note="Shown small on the course page, so past buyers recognise it." />
            <div>
              <Text label="Cover picture (optional)" value={product.thumbnail} placeholder="https://…" onChange={(v) => change((d) => { d.thumbnail = v; })} note="Paste a link, or upload a 16:9 picture. Without one, we draw a cover." />
              <label className="btn btn-small mt-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-signal">Upload a picture<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={upload} /></label>
            </div>
            <Cover slug={live.slug} kind={product.kind} track={product.track} thumbnail={/^(https:\/\/.|\/api\/images\/)/.test(product.thumbnail) ? product.thumbnail : ""} className="rounded-lg border border-line" />
            <Lines label="What students will learn" value={product.outcomes} onChange={(v) => change((d) => { d.outcomes = v; })} />
            <Lines label="Tools" value={product.tools} onChange={(v) => change((d) => { d.tools = v; })} />
            <Lines label="What students need first" value={product.needs} onChange={(v) => change((d) => { d.needs = v; })} />
          </div>
        )}

        {tab === "price" && (
          <div className="max-w-4xl">
            <div className="mb-6 grid gap-3">
              <label className="flex cursor-pointer gap-3"><input type="checkbox" className="mt-1 size-4 shrink-0 accent-signal" checked={product.waitlist} onChange={(e) => change((d) => { d.waitlist = e.target.checked; })} /><span>Not open yet: show a waitlist<span className="block text-sm text-muted">Visitors see the plan and can leave their email. No price appears and nobody can enrol.</span></span></label>
              <label className="flex cursor-pointer gap-3"><input type="checkbox" className="mt-1 size-4 shrink-0 accent-signal" checked={free} onChange={(e) => change((d) => { Object.assign(d, e.target.checked ? { priceInr: 0, priceUsd: 0, pricePpp: null, saleInr: null, saleUsd: null } : { priceInr: 499, priceUsd: 19 }); })} /><span>Free<span className="block text-sm text-muted">Anyone who signs in can open it in one click.</span></span></label>
            </div>
            {!free && (
              <>
                <div className="grid items-start gap-5 sm:grid-cols-3">
                  <Money label="India (₹)" value={product.priceInr} onChange={(v) => change((d) => { d.priceInr = v ?? 0; })} />
                  <Money label="Everywhere else ($)" value={product.priceUsd} onChange={(v) => change((d) => { d.priceUsd = v ?? 0; })} />
                  <Money label="Lower-income countries ($, optional)" value={product.pricePpp} onChange={(v) => change((d) => { d.pricePpp = v; })} />
                  <Money label="Sale price, India (₹, optional)" value={product.saleInr} onChange={(v) => change((d) => { d.saleInr = v; })} />
                  <Money label="Sale price, everywhere else ($, optional)" value={product.saleUsd} onChange={(v) => change((d) => { d.saleUsd = v; })} />
                </div>
                <p className="mt-3 text-sm text-muted">While a sale price is set, it&apos;s what people pay, and the usual price is shown crossed out. Only use a usual price you have really charged.</p>
              </>
            )}
            {product.priceUsd >= 1 && product.priceInr >= 1 && (
              <div className="panel mt-6 p-5">
                <p className="text-sm text-muted">Other currencies are converted from the dollar price and rounded. About:</p>
                <ul className="mt-3 flex flex-wrap gap-x-7 gap-y-2 font-mono">{["EUR", "GBP", "AED", "SGD", "CAD", "AUD"].map((c) => <li key={c}>{format(priceIn(base, "standard", c, FALLBACK_RATES), c)}</li>)}</ul>
              </div>
            )}
          </div>
        )}

        {tab === "files" && (
          <div className="max-w-4xl">
            <p className="mb-5 text-muted">Files, tools and pages for everyone who has this. {product.kind === "course" && "To attach something to one lesson, open that lesson under Curriculum. "}Google Drive files are passed through our server, so students never see their link. Any other https:// link opens on its own site, so its address is visible to them once they get there.</p>
            <Files files={product.files} onChange={(edit) => change((d) => edit(d.files))} />
          </div>
        )}
      </div>
    </>
  );
}
