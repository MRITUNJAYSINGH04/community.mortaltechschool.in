/* Admin: the short form that makes a product to sell. */
"use client";

import Link from "next/link";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { renderSVG } from "uqr";
import { FORMAT_NAMES, type Format } from "@/lib/catalog";
import { uploadPicture } from "@/lib/picture";
import type { Zones } from "@/lib/pricing";
import { send } from "@/lib/send";
import { uploadFile } from "@/lib/upload";
import { Copy } from "./copy";
import { PricePreview } from "./price-fields";

type Made = { id: string; slug: string };
const KINDS = Object.entries(FORMAT_NAMES).filter(([id]) => id !== "vault") as [Format, string][];
const kindOf = (file: File): Format => { const t = file.type; return t === "application/pdf" ? "pdf" : t.startsWith("image/") ? "image" : t.startsWith("video/") ? "video" : t.startsWith("audio/") ? "music" : /zip|compressed/.test(t) ? "code" : "doc"; };

export function PageForm({ products, zones, site }: { products: { id: string; title: string }[]; zones: Zones; site: string }) {
  const [kind, setKind] = useState<Format | "pack">("pdf");
  const [chosen, setChosen] = useState(false); // once picked by hand, a file no longer changes it
  const [cover, setCover] = useState("");
  const [files, setFiles] = useState<{ title: string; link: string }[]>([]);
  const [includes, setIncludes] = useState<string[]>([]);
  const [price, setPrice] = useState(0);
  const [off, setOff] = useState(0);
  const [shop, setShop] = useState(true);
  const [state, setState] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<(Made & { title: string }) | null>(null);
  const sale = off > 0 && price > 0 ? Math.max(1, Math.round((price * (100 - off)) / 100)) : null;

  async function addCover(event: ChangeEvent<HTMLInputElement>) {
    const picture = event.target.files?.[0];
    event.target.value = "";
    if (!picture) return;
    setBusy(true); setError("");
    const result = await uploadPicture(picture);
    if ("url" in result) setCover(result.url); else setError(result.problem);
    setBusy(false);
  }
  async function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const list = [...(event.target.files ?? [])];
    event.target.value = "";
    setBusy(true); setError("");
    for (const file of list) {
      const reply = await uploadFile(file, "file", (n) => setState(`Uploading ${file.name}: ${n}%`));
      if (!reply.ok) { setError(reply.message); break; }
      if (!chosen && !files.length) setKind(kindOf(file));
      setFiles((all) => [...all, { title: file.name.replace(/\.[a-z0-9]{1,8}$/i, ""), link: `upload:${reply.file.id}` }]);
    }
    setState(""); setBusy(false);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget), title = String(form.get("title"));
    setBusy(true); setError("");
    const pack = kind === "pack", reply = await send<Made>("/api/admin/pages", {
      id: null, title, format: pack ? null : kind, pack, thumbnail: cover, summary: form.get("summary"), page: { body: String(form.get("body")).trim() || undefined, button: String(form.get("button")).trim() || undefined },
      priceInr: price, saleInr: sale, files: pack ? [] : files.filter((f) => f.link.trim()).map((f) => ({ id: null, title: f.title.trim() || title, link: f.link.trim() })), includes: pack ? includes : [], hidden: !shop,
    });
    setBusy(false);
    if (!reply.ok) return setError(reply.message);
    setMade({ ...reply.data, title });
    scrollTo({ top: 0 });
  }

  if (made) return <Share made={made} site={site} onMore={() => { setMade(null); setFiles([]); setCover(""); setPrice(0); setOff(0); setIncludes([]); setChosen(false); }} />;
  return (
    <form onSubmit={submit} className="grid items-start gap-x-10 gap-y-8 xl:grid-cols-[minmax(0,1fr)_23rem]">
      <div className="grid min-w-0 gap-6">
        <label><span className="label">What are you selling?</span><select className="field" value={kind} onChange={(e) => { setKind(e.target.value as Format); setChosen(true); }}>{KINDS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}<option value="pack">A pack of things I already sell</option></select></label>
        <label><span className="label">Title</span><input name="title" required minLength={2} maxLength={200} className="field" placeholder="100 ready-made AI prompts" /></label>
        <label><span className="label">One line about it</span><input name="summary" maxLength={400} className="field" /></label>
        <label><span className="label">Description</span><textarea name="body" rows={9} maxLength={20000} className="field" /><span className="mt-1 block text-sm text-low">Start a line with ## for a heading, or - for a list.</span></label>
        {kind === "pack" ? (
          <fieldset><legend className="label">What&apos;s in the pack</legend>{products.length === 0 ? <p className="text-muted">Nothing on sale to put in it yet.</p> : <ul className="panel divide-y divide-line">{products.map((p) => <li key={p.id}><label className="flex cursor-pointer gap-3 px-4 py-3"><input type="checkbox" className="mt-1 size-4 shrink-0 accent-signal" checked={includes.includes(p.id)} onChange={(e) => setIncludes(e.target.checked ? [...includes, p.id] : includes.filter((id) => id !== p.id))} />{p.title}</label></li>)}</ul>}</fieldset>
        ) : (
          <fieldset>
            <legend className="label">What buyers get</legend>
            {files.length > 0 && <ul className="mb-3 grid gap-2">{files.map((f, i) => (
              <li key={i} className="flex flex-wrap gap-2"><input aria-label={`Name of file ${i + 1}`} placeholder="Name" maxLength={200} className="field min-w-0 flex-1 basis-44" value={f.title} onChange={(e) => setFiles(files.map((x, n) => (n === i ? { ...x, title: e.target.value } : x)))} />
                {f.link.startsWith("upload:") ? <span className="field flex min-w-0 flex-1 basis-44 items-center text-sm text-muted">Uploaded</span> : <input aria-label={`Link ${i + 1}`} type="url" placeholder="https://" className="field min-w-0 flex-1 basis-44" value={f.link} onChange={(e) => setFiles(files.map((x, n) => (n === i ? { ...x, link: e.target.value } : x)))} />}
                <button type="button" className="btn" onClick={() => setFiles(files.filter((_, n) => n !== i))}>Remove<span className="sr-only"> file {i + 1}</span></button></li>
            ))}</ul>}
            <div className="flex flex-wrap items-center gap-3">
              <label className={`btn focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-signal ${busy ? "pointer-events-none opacity-60" : ""}`}>Upload files<input type="file" multiple disabled={busy} className="sr-only" onChange={addFiles} /></label>
              <button type="button" className="btn" onClick={() => setFiles([...files, { title: "", link: "" }])}>Add a link</button>
              <span role="status" className="text-sm text-muted">{state || "Up to 50 MB each. For bigger files, paste a Google Drive link."}</span>
            </div>
          </fieldset>
        )}
      </div>
      <div className="grid min-w-0 gap-6">
        <div>
          <span className="label">Cover picture</span>
          {/* eslint-disable-next-line @next/next/no-img-element -- it can come from any host */}
          <div className="mb-3 grid aspect-video place-items-center overflow-hidden rounded-md border border-line bg-surface text-sm text-low">{cover ? <img src={cover} alt="" className="size-full object-cover" /> : "No picture yet"}</div>
          <div className="flex gap-3"><label className="btn btn-small focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-signal">{cover ? "Change picture" : "Upload a picture"}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={addCover} /></label>{cover && <button type="button" className="btn btn-small" onClick={() => setCover("")}>Remove</button>}</div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <label><span className="label">Price (₹)</span><input type="number" required min={1} max={10_000_000} step={1} className="field font-mono" value={price || ""} onChange={(e) => setPrice(Math.max(0, Math.round(Number(e.target.value))))} /></label>
          <label><span className="label">Discount (%)</span><input type="number" min={0} max={95} step={1} placeholder="0" className="field font-mono" value={off || ""} onChange={(e) => setOff(Math.min(95, Math.max(0, Math.round(Number(e.target.value)))))} /></label>
        </div>
        {price > 0 && <PricePreview zones={zones} product={{ priceInr: price, saleInr: sale, priceUsd: 0, pricePpp: null, saleUsd: null, autoPrice: true, fixed: {} }} />}
        <label><span className="label">Words on the button</span><input name="button" maxLength={40} placeholder="Buy now" className="field" /></label>
        <label className="flex cursor-pointer gap-3"><input type="checkbox" className="mt-1 size-4 shrink-0 accent-signal" checked={shop} onChange={(e) => setShop(e.target.checked)} /><span>Show it in the shop too<span className="block text-sm text-muted">Without this, only people with the link can find it.</span></span></label>
        {error && <p role="alert" className="border-l-2 border-warn pl-3">{error}</p>}
        <button className="btn btn-main" disabled={busy}>{busy ? "One moment…" : "Create and publish"}</button>
      </div>
    </form>
  );
}

function Share({ made, site, onMore }: { made: Made & { title: string }; site: string; onMore: () => void }) {
  const link = `${site}/p/${made.slug}`, tagged = (from: string) => encodeURIComponent(`${link}?ref=${from}`);
  const places = [["WhatsApp", `https://wa.me/?text=${encodeURIComponent(`${made.title}\n`)}${tagged("whatsapp")}`], ["Telegram", `https://t.me/share/url?url=${tagged("telegram")}&text=${encodeURIComponent(made.title)}`], ["LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${tagged("linkedin")}`]] as const;
  const svg = renderSVG(link, { border: 2 });
  return (
    <section className="panel grid items-start gap-8 p-6 sm:grid-cols-[minmax(0,1fr)_12rem]">
      <div className="min-w-0">
        <h2 className="text-xl">{made.title} is on sale</h2>
        <p className="mt-2 text-muted">Share this link anywhere. It takes payments right away.</p>
        <div className="mt-5 flex flex-wrap gap-3"><input readOnly aria-label="Link to the payment page" value={link} onFocus={(e) => e.target.select()} className="field min-w-0 flex-1 basis-64 font-mono text-sm" /><Copy text={link} label="Copy link" className="btn btn-main" /></div>
        <div className="mt-4 flex flex-wrap gap-3">{places.map(([name, href]) => <a key={name} className="btn btn-small" href={href} target="_blank" rel="noreferrer">{name}</a>)}<a className="btn btn-small" href={`/p/${made.slug}`} target="_blank" rel="noreferrer">See the page</a></div>
        <div className="mt-8 flex flex-wrap gap-3 border-t border-line pt-5"><Link className="btn" href={`/admin/products/${made.id}`}>Change something</Link><button type="button" className="btn" onClick={onMore}>Create another</button></div>
      </div>
      <figure>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt={`QR code for ${link}`} src={`data:image/svg+xml,${encodeURIComponent(svg)}`} className="w-full rounded-md bg-white" />
        <figcaption className="mt-2 text-sm"><a className="link" download={`${made.slug}-qr.svg`} href={`data:image/svg+xml,${encodeURIComponent(svg)}`}>Download the QR code</a></figcaption>
      </figure>
    </section>
  );
}
