"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FORMAT_NAMES, kindName, LEVELS, TRACK_NAMES, type Format, type Level, type TrackId } from "@/lib/catalog";
import { driveLink, videoLink } from "@/lib/links";
import type { Zones } from "@/lib/pricing";
import { send } from "@/lib/send";
import type { EditorProduct } from "@/lib/store";
import { slugOf } from "@/lib/certificate-path";
import { AddReview } from "./add-review";
import { Copy } from "./copy";
import { Curriculum } from "./curriculum";
import { Files, Lines, Text } from "./fields";
import { FaqFields } from "./faq-fields";
import { Picture } from "./picture";
import { PriceFields } from "./price-fields";
import { ProductPreview } from "./product-preview";

export type Change = (edit: (draft: EditorProduct) => void) => void;

/** The server stores bare IDs. Show them as links again, because links are what you paste in. */
function withLinks(product: EditorProduct): EditorProduct {
  const files = (list: EditorProduct["files"]) => list.map((f) => ({ ...f, link: /^(https:\/\/|upload:)/.test(f.link) ? f.link : driveLink(f.link) }));
  return {
    ...product, files: files(product.files),
    modules: product.modules.map((m) => ({ ...m, lessons: m.lessons.map((l) => ({ ...l, video: videoLink(l.video), files: files(l.files) })) })),
  };
}

export function ProductEditor({ initial, others, zones, channels, host }: { initial: EditorProduct; others: { id: string; title: string }[]; zones: Zones; channels: { id: string; name: string }[]; host: string }) {
  const [product, setProduct] = useState(() => withLinks(initial));
  const [live, setLive] = useState({ slug: initial.slug, published: initial.published });
  const [tab, setTab] = useState("page");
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
  const tabs = [["page", "Page details"], ["first", isBundle ? "What's in it" : product.kind === "course" ? "Course" : "What's inside"], ["price", "Price"], ...(isBundle ? [] : [["files", "Files and links"]]), ["more", "More settings"]] as [string, string][];
  const step = tabs.findIndex(([id]) => id === tab), next = tabs[step + 1];
  const free = product.priceInr === 0 && product.priceUsd === 0;

  return (
    <>
      <div className="sticky top-0 z-20 -mx-5 -mt-7 bg-canvas px-5 pt-7 max-lg:top-[7.25rem] lg:-mx-9 lg:px-9">
        <p className="text-sm text-low"><Link href={product.kind === "course" ? "/admin/courses" : "/admin/products"} className="hover:text-ink" onClick={(e) => dirty && !confirm("Leave without saving your changes?") && e.preventDefault()}>{product.kind === "course" ? "Courses" : "Digital products"}</Link> / {product.kind === "course" ? product.title || "Untitled" : kindName(product)}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-3">
          <h1 className="min-w-0 flex-1 basis-72 text-[1.5rem] sm:text-[1.7rem]">{product.title || "Untitled"}</h1>
          <span role="status" className={`text-sm ${dirty ? "text-warn" : "text-low"}`}>{busy ? "Saving…" : dirty ? "Unsaved changes" : "All changes saved"}</span>
          {live.published && <a href={`/${product.hidden ? "p" : "courses"}/${live.slug}`} target="_blank" rel="noreferrer" className="btn btn-small">See as a visitor</a>}
          <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-4 accent-signal" checked={product.published} onChange={(e) => change((d) => { d.published = e.target.checked; })} />Published</label>
          <button type="button" className="btn btn-small btn-main px-5" disabled={busy || !dirty} onClick={save}>Save</button>
        </div>
        {message && <p role="alert" className="mt-3 border-l-2 border-warn pl-3 text-sm">{message.text}</p>}
        <div role="tablist" aria-label="Product" className="tabs mt-3">
          {tabs.map(([id, name], i) => <button key={id} type="button" role="tab" id={`tab-${id}`} aria-controls="editor" aria-selected={tab === id} className="tab" onClick={() => setTab(id)}><span className="mr-2 font-mono text-xs text-low">{i + 1}</span>{name}</button>)}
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
        ) : <Curriculum product={product} change={change} channels={channels} />)}

        {tab === "page" && (
          <div className="grid items-start gap-x-10 gap-y-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
            <div className="grid gap-6">
              <Text label="Title" value={product.title} onChange={(v) => change((d) => { if (!live.published && d.slug === slugOf(d.title) && slugOf(v)) d.slug = slugOf(v); d.title = v; })} />
              <div>
                <label className="block"><span className="label">Link</span><span className="field flex items-center gap-0 font-mono text-sm"><span className="shrink-0 text-low max-sm:hidden">{host}/course/</span><input aria-label="End of the link" className="min-w-0 flex-1 bg-transparent outline-none" value={product.slug} onChange={(e) => change((d) => { d.slug = e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 80); })} /></span></label>
                <div className="mt-2 flex flex-wrap items-center gap-3"><Copy text={`https://${host}/course/${live.slug}`} label="Copy link" /><span className="text-sm text-low">If you change it, the old link still leads here.</span></div>
              </div>
              <label><span className="label">Short description</span><textarea rows={3} maxLength={600} className="field" value={product.summary} onChange={(e) => change((d) => { d.summary = e.target.value; })} /></label>
              <div className="grid items-start gap-6 sm:grid-cols-2">
                <Picture label="Thumbnail" value={product.thumbnail} note="A 16:9 picture. Without one, we draw a cover." onChange={(v) => change((d) => { d.thumbnail = v; })} />
                <Picture label="Header picture (optional)" value={product.page.header ?? ""} note="A wide picture across the top of the page." onChange={(v) => change((d) => { d.page.header = v; })} />
              </div>
              <label><span className="label">Full description (optional)</span><textarea rows={8} maxLength={20000} className="field" value={product.page.body ?? ""} onChange={(e) => change((d) => { d.page.body = e.target.value; })} /><span className="mt-1 block text-sm text-low">Start a line with ## for a heading, or - for a list.</span></label>
              <Lines label={product.kind === "course" ? "What students will learn" : "What it's for"} value={product.outcomes} onChange={(v) => change((d) => { d.outcomes = v; })} />
              <Text label="Words on the button (optional)" value={product.page.button ?? ""} placeholder={free ? "Start free" : "Buy now"} onChange={(v) => change((d) => { d.page.button = v.slice(0, 40); })} />
              <FaqFields items={product.page.faq ?? []} onChange={(edit) => change((d) => edit((d.page.faq ??= [])))} />
              <div><p className="label">Reviews</p><p className="mb-3 text-sm text-muted">Students can review this from their course. You can also add one somebody sent you. <Link className="link" href="/admin/reviews">See all reviews</Link></p><AddReview productId={product.id} /></div>
            </div>
            <ProductPreview product={product} />
          </div>
        )}

        {tab === "more" && (
          <div className="grid max-w-4xl items-start gap-x-5 gap-y-5 sm:grid-cols-2">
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
            <label className="flex cursor-pointer gap-3 self-center"><input type="checkbox" className="mt-1 size-4 shrink-0 accent-signal" checked={product.hidden} onChange={(e) => change((d) => { d.hidden = e.target.checked; })} /><span>Only people with the link<span className="block text-sm text-muted">Keeps it out of the shop, the home page and Google. Share <a className="link break-all" href={`/p/${live.slug}`} target="_blank" rel="noreferrer">/p/{live.slug}</a> instead.</span></span></label>
            <Lines label="Tools" value={product.tools} onChange={(v) => change((d) => { d.tools = v; })} />
            <Lines label="What students need first" value={product.needs} onChange={(v) => change((d) => { d.needs = v; })} />
            <Text label="Earlier name (optional)" value={product.formerly} onChange={(v) => change((d) => { d.formerly = v; })} note="Shown small on the course page, so past buyers recognise it." />
          </div>
        )}

        {tab === "price" && (
          <div className="max-w-4xl">
            <div className="mb-6 grid gap-3">
              <label className="flex cursor-pointer gap-3"><input type="checkbox" className="mt-1 size-4 shrink-0 accent-signal" checked={product.waitlist} onChange={(e) => change((d) => { d.waitlist = e.target.checked; })} /><span>Not open yet: show a waitlist<span className="block text-sm text-muted">Visitors see the plan and can leave their email. No price appears and nobody can enrol.</span></span></label>
              {!product.waitlist && !free && <label className="flex cursor-pointer gap-3"><input type="checkbox" className="mt-1 size-4 shrink-0 accent-signal" checked={product.presell} onChange={(e) => change((d) => { d.presell = e.target.checked; })} /><span>Sell it before it&apos;s ready<span className="block text-sm text-muted">The button says &ldquo;Pre-order&rdquo; until the first lesson or file is added, and buyers are told more is coming.</span></span></label>}
              <label className="flex cursor-pointer gap-3"><input type="checkbox" className="mt-1 size-4 shrink-0 accent-signal" checked={free} onChange={(e) => change((d) => { Object.assign(d, e.target.checked ? { priceInr: 0, priceUsd: 0, pricePpp: null, saleInr: null, saleUsd: null } : { priceInr: 499, priceUsd: 19 }); })} /><span>Free<span className="block text-sm text-muted">Anyone who signs in can open it in one click.</span></span></label>
            </div>
            {!free && (
              <>
                <PriceFields product={product} change={change} zones={zones} />
              </>
            )}
          </div>
        )}

        {tab === "files" && (
          <div className="max-w-4xl">
            <p className="mb-5 text-muted">Files, tools and pages for everyone who has this. {product.kind === "course" && "To attach something to one lesson, open that lesson under Course. "}Google Drive files are passed through our server, so students never see their link. Any other https:// link opens on its own site, so its address is visible to them once they get there.</p>
            <Files files={product.files} onChange={(edit) => change((d) => edit(d.files))} />
          </div>
        )}
        {next && <div className="mt-8 border-t border-line pt-5"><button type="button" className="btn" onClick={() => { setTab(next[0]); scrollTo({ top: 0 }); }}>Next: {next[1]}</button></div>}
      </div>
    </>
  );
}
