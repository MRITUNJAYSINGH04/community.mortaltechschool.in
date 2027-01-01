/* Admin, step 4 of the editor: checkout questions, add-ons and what happens after paying. */
"use client";

import Link from "next/link";
import { FORMAT_NAMES, LEVELS, TRACK_NAMES, type Format, type Level, type TrackId } from "@/lib/catalog";
import type { EditorProduct } from "@/lib/store";
import { Block, Switch } from "./choices";
import { Lines, Text } from "./fields";
import type { Change } from "./product-editor";

const COLOURS = [["#00ff85", "Green"], ["#ffc53d", "Yellow"], ["#3e9bff", "Blue"], ["#a07bff", "Purple"], ["#ff6b6b", "Red"], ["#3dfcd0", "Mint"], ["#ff6fc4", "Pink"]] as const;

/** Look, checkout, sales help, policies and what happens after paying. */
export function ProductSettings({ product: p, change, others, slug }: { product: EditorProduct; change: Change; others: { id: string; title: string }[]; slug: string }) {
  const { page, extra } = p, questions = page.questions ?? [], choices = others.filter((o) => o.id !== p.id);
  return (
    <div className="grid max-w-3xl gap-10">
      <Block title="Style" text="The colour of the buttons and highlights on this page.">
        <div role="radiogroup" aria-label="Colour" className="flex flex-wrap gap-3">{COLOURS.map(([hex, name], i) => <label key={hex} title={name} className="grid size-10 cursor-pointer place-items-center rounded-full border-2 border-transparent has-checked:border-ink has-focus-visible:outline-2"><input type="radio" name="colour" aria-label={name} className="sr-only" checked={(page.colour || COLOURS[0][0]) === hex} onChange={() => change((d) => { d.page.colour = i === 0 ? undefined : hex; })} /><span className="size-7 rounded-full" style={{ background: hex }} /></label>)}</div>
      </Block>
      <Block title="Checkout questions" text="Asked just before payment. The email is always asked, unless the buyer is signed in. The answers are under Orders.">
        {questions.length > 0 && <ul className="grid gap-3">{questions.map((q, i) => (
          <li key={i} className="panel flex flex-wrap items-center gap-3 p-3"><input aria-label={`Question ${i + 1}`} className="field min-w-0 flex-1 basis-52" maxLength={150} placeholder="What's your name?" value={q.label} onChange={(e) => change((d) => { d.page.questions![i]!.label = e.target.value; })} />
            <select aria-label={`Kind of answer ${i + 1}`} className="field w-auto" value={q.kind} onChange={(e) => change((d) => { d.page.questions![i]!.kind = e.target.value as "text" | "phone"; })}><option value="text">Text</option><option value="phone">Phone number</option></select>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-signal" checked={q.required} onChange={(e) => change((d) => { d.page.questions![i]!.required = e.target.checked; })} />Required</label>
            <button type="button" className="btn btn-small" onClick={() => change((d) => { d.page.questions!.splice(i, 1); })}>Remove<span className="sr-only"> question {i + 1}</span></button></li>
        ))}</ul>}
        <div className="flex flex-wrap gap-3">{([["Ask for a name", { label: "What's your name?", kind: "text", required: true }], ["Ask for a phone number", { label: "Your phone number", kind: "phone", required: true }], ["Add a question", { label: "", kind: "text", required: false }]] as const).map(([name, q]) => <button key={name} type="button" className="btn btn-small" disabled={questions.length >= 8} onClick={() => change((d) => { (d.page.questions ??= []).push({ ...q }); })}>{name}</button>)}</div>
      </Block>
      <Block title="Boost sales">
        <Switch title="Bump offer" text="Offer another product at checkout, for less. Buyers add it with one tick." on={Boolean(page.bump)} onChange={(on) => change((d) => { d.page.bump = on && choices[0] ? { id: choices[0].id, percent: 20, text: "" } : undefined; })}>
          {page.bump ? <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
            <label><span className="label">Product</span><select className="field" value={page.bump.id} onChange={(e) => change((d) => { d.page.bump!.id = e.target.value; })}>{choices.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}</select></label>
            <label><span className="label">Discount (%)</span><input type="number" min={0} max={95} className="field font-mono" value={page.bump.percent} onChange={(e) => change((d) => { d.page.bump!.percent = Number(e.target.value); })} /></label>
            <div className="sm:col-span-2"><Text label="Why add it (optional)" value={page.bump.text} placeholder="Practise with the same tools on your phone." onChange={(v) => change((d) => { d.page.bump!.text = v.slice(0, 200); })} /></div>
            <p className="text-sm text-muted sm:col-span-2">It only shows while that product is published and has a price.</p>
          </div> : choices.length === 0 ? <p className="text-sm text-muted">You need a second product for this.</p> : undefined}
        </Switch>
        <Switch title="Automated email" text="Add your own words to the email buyers get after paying. The receipt is always in it." on={Boolean(extra.email)} onChange={(on) => change((d) => { d.extra.email = on ? { subject: "", text: "" } : undefined; })}>
          {extra.email && <div className="grid gap-4"><Text label="Subject (optional)" value={extra.email.subject} placeholder={`You're enrolled: ${p.title}`} onChange={(v) => change((d) => { d.extra.email!.subject = v.slice(0, 150); })} /><label><span className="label">Message</span><textarea rows={5} maxLength={3000} className="field" value={extra.email.text} onChange={(e) => change((d) => { d.extra.email!.text = e.target.value; })} /></label></div>}
        </Switch>
      </Block>
      <Block title="Terms and policies" text={<>Only for this page. They show at checkout, next to the site&apos;s own <a className="link" href="/policies" target="_blank" rel="noreferrer">policies</a>.</>}>
        {([["terms", "Terms and conditions", "Extra terms buyers can read before paying."], ["refund", "Refund policy", "Shown in place of the usual line about refunds."]] as const).map(([key, title, text]) => (
          <Switch key={key} title={title} text={text} on={page[key] !== undefined} onChange={(on) => change((d) => { d.page[key] = on ? "" : undefined; })}>{page[key] !== undefined && <textarea aria-label={title} rows={5} maxLength={10000} className="field" value={page[key]} onChange={(e) => change((d) => { d.page[key] = e.target.value; })} />}</Switch>
        ))}
      </Block>
      <Block title="After the purchase">
        <Switch title="Show a message and a link" text="For example a private WhatsApp group. Only people who paid see it." on={Boolean(extra.thanks)} onChange={(on) => change((d) => { d.extra.thanks = on ? { text: "", link: "" } : undefined; })}>
          {extra.thanks && <div className="grid gap-4"><label><span className="label">Message</span><textarea rows={3} maxLength={1000} className="field" value={extra.thanks.text} onChange={(e) => change((d) => { d.extra.thanks!.text = e.target.value; })} /></label><Text label="Link (optional)" value={extra.thanks.link} placeholder="https://" onChange={(v) => change((d) => { d.extra.thanks!.link = v; })} /></div>}
        </Switch>
      </Block>
      <Block title="Where it shows">
        <Switch title="Featured" text="Shows it on the home page. Up to six show." on={p.featured} onChange={(on) => change((d) => { d.featured = on; })} />
        <Switch title="Only people with the link" text={<>Keeps it out of the shop, the home page and Google. Share <a className="link break-all" href={`/p/${slug}`} target="_blank" rel="noreferrer">/p/{slug}</a> instead.</>} on={p.hidden} onChange={(on) => change((d) => { d.hidden = on; })} />
      </Block>
      <Block title="Details">
        <div className="grid items-start gap-5 sm:grid-cols-2">
          <label><span className="label">Type</span><select className="field" value={p.kind} onChange={(e) => change((d) => { d.kind = e.target.value as EditorProduct["kind"]; })}><option value="course">Course</option><option value="toolkit">Digital product</option><option value="bundle">Bundle</option></select></label>
          {p.kind === "toolkit" && <label><span className="label">What kind of product</span><select className="field" value={p.format ?? "vault"} onChange={(e) => change((d) => { d.format = e.target.value as Format; })}>{Object.entries(FORMAT_NAMES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>}
          <label><span className="label">Category</span><select className="field" value={p.track ?? ""} onChange={(e) => change((d) => { d.track = (e.target.value || null) as TrackId | null; })}><option value="">None</option>{Object.entries(TRACK_NAMES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
          <label><span className="label">Level</span><select className="field" value={p.level} onChange={(e) => change((d) => { d.level = e.target.value as Level; })}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></label>
          <div className="sm:col-span-2"><Lines label="What students need first" value={p.needs} onChange={(v) => change((d) => { d.needs = v; })} /></div>
          <Text label="Earlier name (optional)" value={p.formerly} onChange={(v) => change((d) => { d.formerly = v; })} note="Shown small on the page, so past buyers recognise it." />
        </div>
        <p className="text-sm text-muted">Automatic messages to people who comment are under <Link className="link" href="/admin/social/auto-dm">Auto DM</Link>.</p>
      </Block>
    </div>
  );
}
