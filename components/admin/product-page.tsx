/* Admin, step 1 of the editor: title, cover, description and the parts of the page. */
"use client";

import Link from "next/link";
import { useState, type ChangeEvent, type ReactNode } from "react";
import { slugOf } from "@/lib/certificate-path";
import { shows, type PagePart } from "@/lib/catalog";
import { uploadPicture } from "@/lib/picture";
import type { EditorProduct } from "@/lib/store";
import { AddReview } from "./add-review";
import { Block } from "./choices";
import { Copy } from "./copy";
import { FaqFields } from "./faq-fields";
import { Arrows, Lines, Text } from "./fields";
import { Picture } from "./picture";
import type { Change } from "./product-editor";
import { RichText } from "./rich-text";

/** One optional part of the page: a switch, and a way to fill it in. */
function Part({ title, text, on, onChange, children }: { title: string; text: string; on: boolean; onChange: (on: boolean) => void; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="panel">
      <div className="flex items-center gap-4 p-4">
        <div className="min-w-0 flex-1"><p className="font-semibold">{title}</p><p className="mt-0.5 text-sm text-muted">{text}</p></div>
        {children && <button type="button" aria-expanded={open} className="link shrink-0 text-sm font-semibold" onClick={() => setOpen(!open)}>{open ? "Close" : "Set up"}<span className="sr-only">: {title}</span></button>}
        <input type="checkbox" role="switch" aria-label={`Show: ${title}`} className="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
      </div>
      {open && <div className="grid gap-4 border-t border-line p-4">{children}</div>}
    </li>
  );
}

function Gallery({ pictures, onChange }: { pictures: string[]; onChange: (edit: (d: string[]) => void) => void }) {
  const [state, setState] = useState("");
  async function add(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])].slice(0, 10 - pictures.length);
    event.target.value = "";
    for (const file of files) {
      setState(`Uploading ${file.name}`);
      const r = await uploadPicture(file);
      if ("problem" in r) return setState(r.problem);
      onChange((d) => { d.push(r.url); });
    }
    setState("");
  }
  return (
    <>
      {pictures.length > 0 && <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">{pictures.map((url, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- the address can be on any host
        <li key={url + i} className="border border-line"><img src={url} alt={`Picture ${i + 1}`} className="aspect-video w-full object-cover" /><div className="flex items-center justify-between p-1"><Arrows name={`picture ${i + 1}`} index={i} count={pictures.length} onMove={(to) => onChange((d) => { d.splice(to, 0, ...d.splice(i, 1)); })} /><button type="button" className="px-2 text-sm text-muted hover:text-ink" onClick={() => onChange((d) => { d.splice(i, 1); })}>Remove<span className="sr-only"> picture {i + 1}</span></button></div></li>
      ))}</ul>}
      <div className="flex flex-wrap items-center gap-3"><label className={`btn btn-small focus-within:outline-2 focus-within:outline-signal ${pictures.length >= 10 ? "pointer-events-none opacity-50" : ""}`}>Upload pictures<input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={pictures.length >= 10} onChange={add} /></label><span role="status" className="text-sm text-muted">{state || `${pictures.length} of 10`}</span></div>
    </>
  );
}

export function ProductPage({ product: p, change, others, host, live }: { product: EditorProduct; change: Change; others: { id: string; title: string }[]; host: string; live: { slug: string; published: boolean } }) {
  const { page } = p, course = p.kind === "course", choices = others.filter((o) => o.id !== p.id);
  const part = (id: PagePart) => ({ on: shows(p, id), onChange: (on: boolean) => change((d) => { d.page.hide = [...(d.page.hide ?? []).filter((x) => x !== id), ...(on ? [] : [id])]; }) });
  return (
    <div className="grid gap-10">
      <Block title={`Tell us about your ${course ? "course" : "product"}`}>
        <Text label="Title" value={p.title} onChange={(v) => change((d) => { if (!live.published && d.slug === slugOf(d.title) && slugOf(v)) d.slug = slugOf(v); d.title = v; })} />
        <label><span className="label">Short description</span><textarea rows={3} maxLength={600} className="field" value={p.summary} onChange={(e) => change((d) => { d.summary = e.target.value; })} /></label>
        <Picture label="Cover picture" value={p.thumbnail} note="1280 x 720 (16:9) is best. Without one, we draw a cover." onChange={(v) => change((d) => { d.thumbnail = v; })} />
        <Text label="Or a cover video (optional)" value={page.video ?? ""} placeholder="YouTube, Vimeo or Google Drive link" note="Plays at the top of the page, in place of the picture." onChange={(v) => change((d) => { d.page.video = v || undefined; })} />
        <Picture label="Wide header picture (optional)" value={page.header ?? ""} note="Across the top of the page." onChange={(v) => change((d) => { d.page.header = v; })} />
        <RichText label="Description" value={page.body ?? ""} max={20000} onChange={(v) => change((d) => { d.page.body = v; })} />
        <Text label="Button text" value={page.button ?? ""} placeholder={p.priceInr === 0 ? "Enrol for free" : "Enrol now"} onChange={(v) => change((d) => { d.page.button = v.slice(0, 40); })} />
      </Block>
      <Block title="Optional sections" text="Switch off what you don't want to show. Empty ones stay hidden by themselves.">
        <ul className="grid gap-3">
          {course && <Part title="About me" text="Your picture, name and a few words about you." {...part("about")}><p className="text-sm text-muted">It is the same on every course. <Link className="link" href="/admin/appearance">Change it under Appearance</Link>.</p></Part>}
          <Part title="Enrolment count" text="How many people have it. Always the real number." on={page.count ?? false} onChange={(on) => change((d) => { d.page.count = on || undefined; })} />
          <Part title={course ? "Course highlights" : "Highlights"} text="Lessons, hours and what's included, taken from your lessons." {...part("highlights")} />
          <Part title={course ? "Course benefits" : "What it's for"} text="What a student walks away with. Write a short title, a colon, then more about it: both show in a box." {...part("benefits")}><Lines label="Benefits" value={p.outcomes} onChange={(v) => change((d) => { d.outcomes = v; })} /></Part>
          <Part title="Skills in simple words" text="Short names, such as “Mobile phone security” or “Web hacking”. Shown after the tools." {...part("skills")}><Lines label="Skills" value={page.skills ?? []} onChange={(v) => change((d) => { d.page.skills = v; })} /></Part>
          <Part title="Tools" text="The tools taught, each with its own link." {...part("tools")}><Lines label="Tools" value={p.tools} onChange={(v) => change((d) => { d.tools = v; })} /></Part>
          <Part title="Gallery" text="Pictures showing what is inside." {...part("gallery")}><Gallery pictures={page.gallery ?? []} onChange={(edit) => change((d) => edit((d.page.gallery ??= [])))} /></Part>
          <Part title="Testimonials" text="Reviews from students who already took it." {...part("reviews")}><p className="text-sm text-muted">Students can write one from their course. You can also add one somebody sent you. <Link className="link" href="/admin/reviews">See all reviews</Link></p><AddReview productId={p.id} /></Part>
          <Part title="FAQ" text="Answer what buyers ask before they pay." {...part("faq")}><FaqFields items={page.faq ?? []} onChange={(edit) => change((d) => edit((d.page.faq ??= [])))} /></Part>
          <Part title="Showcase products" text="Point buyers to other things you sell." {...part("more")}>{choices.length === 0 ? <p className="text-sm text-muted">You have no other products yet.</p> : <ul className="grid gap-2">{choices.map((o) => <li key={o.id}><label className="flex cursor-pointer gap-3"><input type="checkbox" className="mt-1 size-4 shrink-0 accent-signal" checked={page.more?.includes(o.id) ?? false} onChange={(e) => change((d) => { d.page.more = [...(d.page.more ?? []).filter((id) => id !== o.id), ...(e.target.checked ? [o.id] : [])]; })} />{o.title}</label></li>)}</ul>}</Part>
        </ul>
      </Block>
      <Block title="Page address">
        <label className="block"><span className="label">Link</span><span className="field flex items-center gap-0 font-mono text-sm"><span className="shrink-0 text-low max-sm:hidden">{host}/course/</span><input aria-label="End of the link" className="min-w-0 flex-1 bg-transparent outline-none" value={p.slug} onChange={(e) => change((d) => { d.slug = e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 80); })} /></span></label>
        <div className="flex flex-wrap items-center gap-3"><Copy text={`https://${host}/course/${live.slug}`} label="Copy link" /><span className="text-sm text-low">If you change it, the old link still leads here.</span></div>
      </Block>
    </div>
  );
}
