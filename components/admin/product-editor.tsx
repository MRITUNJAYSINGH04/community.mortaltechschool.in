/* Admin: the editor for a product, in four steps. Each step is a file of its own: product-page, curriculum, product-price and product-settings. */
"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { driveLink, videoLink } from "@/lib/links";
import type { Zones } from "@/lib/pricing";
import { send } from "@/lib/send";
import type { EditorProduct } from "@/lib/store";
import { kindName } from "@/lib/catalog";
import { Block, Switch } from "./choices";
import type { CouponRow } from "./coupons";
import { Curriculum } from "./curriculum";
import { Files } from "./fields";
import { ProductPage } from "./product-page";
import { ProductPreview } from "./product-preview";
import { ProductPrice } from "./product-price";
import { ProductSettings } from "./product-settings";

export type Change = (edit: (draft: EditorProduct) => void) => void;

/** The server stores bare IDs. Show them as links again, because links are what you paste in. */
let keys = 0;
/** A mark for a lesson in this window, so a slow upload still finds it after it has moved. It is never saved. */
export const lessonKey = () => `k${++keys}`;
function withLinks(product: EditorProduct, before?: EditorProduct): EditorProduct {
  const files = (list: EditorProduct["files"]) => list.map((f) => ({ ...f, link: /^(https:\/\/|upload:)/.test(f.link) ? f.link : driveLink(f.link) }));
  return {
    ...product, files: files(product.files), page: { ...product.page, ...(product.page.video && { video: videoLink(product.page.video) }) },
    modules: product.modules.map((m, i) => ({ ...m, lessons: m.lessons.map((l, n) => ({ ...l, key: before?.modules[i]?.lessons[n]?.key ?? lessonKey(), video: videoLink(l.video), files: files(l.files) })) })),
  };
}

export function ProductEditor({ initial, others, zones, channels, host, coupons, payments }: { initial: EditorProduct; others: { id: string; title: string }[]; zones: Zones; channels: { id: string; name: string }[]; host: string; coupons: CouponRow[] | null; payments: boolean }) {
  const [product, setProduct] = useState(() => withLinks(initial));
  const [live, setLive] = useState({ slug: initial.slug, published: initial.published });
  const [tab, setTab] = useState("page");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);

  const during = useRef<((draft: EditorProduct) => void)[] | null>(null);
  const change: Change = (edit) => {
    during.current?.push(edit);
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

  /** Saves everything. Publishing and hiding are saves too, with the page switched on or off. */
  async function save(published = product.published) {
    setBusy(true);
    during.current = [];
    const { id, ...body } = { ...product, published };
    const reply = await send<EditorProduct>(`/api/admin/products/${id}`, body, "PUT");
    setBusy(false);
    const later = during.current ?? [];
    during.current = null;
    if (!reply.ok) return setMessage({ text: reply.message, bad: true });
    // What was typed while it was saving isn't saved yet, so it goes back on top.
    const next = withLinks(reply.data, product);
    for (const edit of later) edit(next);
    setProduct(next);
    setLive({ slug: reply.data.slug, published: reply.data.published });
    setDirty(later.length > 0);
    setMessage(null);
  }

  const isBundle = product.kind === "bundle";
  const tabs = [["page", "Page details"], ["first", isBundle ? "What's in it" : product.kind === "course" ? "Course" : "What's inside"], ["price", "Pricing"], ["more", "Settings"]] as [string, string][];
  const step = tabs.findIndex(([id]) => id === tab), next = tabs[step + 1];
  const course = product.kind === "course";

  return (
    <>
      <div className="sticky top-0 z-20 -mx-4 -mt-6 bg-canvas px-4 pt-3 sm:pt-6 max-lg:top-[4.25rem] sm:-mx-5 sm:px-5 short:relative short:top-0 lg:-mx-9 lg:-mt-7 lg:px-9 lg:pt-7">
        <p className="truncate text-sm text-low"><Link href={product.kind === "course" ? "/admin/courses" : "/admin/products"} className="hover:text-ink" onClick={(e) => dirty && !confirm("Leave without saving your changes?") && e.preventDefault()}>{product.kind === "course" ? "Courses" : "Digital products"}</Link> / {product.kind === "course" ? product.title || "Untitled" : kindName(product)}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 sm:mt-2 sm:gap-x-4 sm:gap-y-3">
          <h1 className="min-w-0 flex-1 basis-full text-[1.25rem] max-sm:truncate max-sm:pb-0.5 sm:basis-72 sm:text-[1.7rem]">{product.title || "Untitled"}</h1>
          <span role="status" className={`text-sm max-sm:basis-full ${dirty ? "text-warn" : "text-low"}`}>{busy ? "Saving…" : dirty ? "Changes not saved yet" : live.published ? "Live on your site" : "Draft: only you can see it"}</span>
          {live.published && <a href={`/${product.hidden ? "p" : "courses"}/${live.slug}`} target="_blank" rel="noreferrer" className="btn btn-small">See as a visitor</a>}
          {live.published ? <>
            <button type="button" className="link tap text-sm text-muted" disabled={busy} onClick={() => confirm("Take this off your site? People who have it keep it. Nothing is deleted.") && void save(false)}>Unpublish</button>
            <button type="button" className="btn btn-small btn-main px-5 max-sm:ml-auto" disabled={busy || !dirty} onClick={() => void save()}>Save changes</button>
          </> : <>
            <button type="button" className="btn btn-small" disabled={busy || !dirty} onClick={() => void save(false)}>Save draft</button>
            <button type="button" className="btn btn-small btn-main px-5" disabled={busy} onClick={() => void save(true)}>Publish</button>
          </>}
        </div>
        {message && <p role="alert" className="mt-3 border-l-2 border-warn pl-3 text-sm">{message.text}</p>}
        <div role="tablist" aria-label="Product" className="tabs mt-1.5 sm:mt-3">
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

        {tab === "first" && !isBundle && (
          <div className="mt-12 grid max-w-4xl gap-10">
            <Block title="Files and links" text={`For everyone who has this. ${course ? "To attach something to one lesson, open that lesson above. " : ""}Google Drive files are passed through our server, so students never see their link. Any other https:// link opens on its own site.`}><Files files={product.files} onChange={(edit) => change((d) => edit(d.files))} /></Block>
            {course && <Block title="Live classes" text="Zoom, Google Meet or any other link. Students see them in their course, and nobody else does."><Live product={product} change={change} /></Block>}
            {course && (
              <Block title="Completion certificate">
                <Switch title="Reward students who finish" text="A certificate with their name, a number anyone can check and a link for LinkedIn." on={!product.page.noCertificate} onChange={(on) => change((d) => { d.page.noCertificate = on ? undefined : true; })}>
                  {!product.page.noCertificate && <div className="flex flex-wrap items-end gap-5"><label className="w-56"><span className="label">Lessons to finish (%)</span><input className="field font-mono" type="number" min={1} max={100} step={1} value={product.passPercent || ""} onChange={(e) => change((d) => { d.passPercent = Number(e.target.value); })} /></label><Link className="btn" href="/admin/certificates">See certificates</Link></div>}
                </Switch>
              </Block>
            )}
          </div>
        )}
        {tab !== "first" && (
          <div className="grid items-start gap-x-10 gap-y-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
            {tab === "page" ? <ProductPage product={product} change={change} others={others} host={host} live={live} />
              : tab === "price" ? <ProductPrice product={product} change={change} zones={zones} coupons={coupons} payments={payments} link={`https://${host}/${product.hidden ? "p" : "courses"}/${live.slug}`} />
              : <ProductSettings product={product} change={change} others={others} slug={live.slug} />}
            <ProductPreview product={product} others={others} />
          </div>
        )}
        {next && <div className="mt-8 border-t border-line pt-5"><button type="button" className="btn" onClick={() => { setTab(next[0]); scrollTo({ top: 0 }); }}>Next: {next[1]}</button></div>}
      </div>
    </>
  );
}

/** The input shows the admin's own clock. It is saved as a moment in time, so every student sees their own. */
const local = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };

function Live({ product, change }: { product: EditorProduct; change: Change }) {
  const classes = product.extra.live ?? [];
  return (
    <>
      {classes.length > 0 && <ul className="grid gap-3">{classes.map((c, i) => (
        <li key={i} className="panel grid items-end gap-3 p-3 sm:grid-cols-[1fr_14rem_auto]">
          <input aria-label={`Live class ${i + 1}: title`} className="field" maxLength={150} placeholder="Weekend doubt session" value={c.title} onChange={(e) => change((d) => { d.extra.live![i]!.title = e.target.value; })} />
          <input aria-label={`Live class ${i + 1}: date and time`} type="datetime-local" className="field" value={local(c.at)} onChange={(e) => change((d) => { d.extra.live![i]!.at = e.target.value ? new Date(e.target.value).toISOString() : ""; })} />
          <button type="button" className="btn btn-small" onClick={() => change((d) => { d.extra.live!.splice(i, 1); })}>Remove<span className="sr-only"> live class {i + 1}</span></button>
          <input aria-label={`Live class ${i + 1}: link`} className="field font-mono text-sm sm:col-span-3" placeholder="https://meet.google.com/…" value={c.link} onChange={(e) => change((d) => { d.extra.live![i]!.link = e.target.value; })} />
        </li>
      ))}</ul>}
      <div><button type="button" className="btn btn-small" onClick={() => change((d) => { (d.extra.live ??= []).push({ title: "", at: new Date(Date.now() + 86_400_000).toISOString(), link: "" }); })}>Add a live class</button></div>
    </>
  );
}
