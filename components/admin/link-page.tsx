/* Admin: what is on /links, and the invite links of the groups. */
"use client";

import { useState } from "react";
import type { Invite, LinkPage } from "@/lib/link-page";
import { Switch } from "./choices";
import { Copy } from "./copy";
import { Arrows, Text } from "./fields";
import { Note } from "./note";
import { Picture } from "./picture";
import { Qr } from "./qr";
import { useAct } from "./use-act";

type Ready = { title: string; url: string; image: string; text: string };

/** The page of links for social media bios. */
export function LinkPageEditor({ initial, site, ready }: { initial: LinkPage; site: string; ready: Ready[] }) {
  const { act, busy, note, setNote } = useAct(), [page, setPage] = useState(initial), [open, setOpen] = useState<number | null>(null), [dirty, setDirty] = useState(false), url = `${site}/links`;
  const change = (edit: (d: LinkPage) => void) => { setPage((old) => { const next = structuredClone(old); edit(next); return next; }); setDirty(true); setNote(null); };
  const add = (item: Ready) => { change((d) => { d.items.push({ ...item, on: true }); }); setOpen(page.items.length); };
  return (
    <div className="grid max-w-3xl gap-8">
      <div className="panel flex flex-wrap items-center gap-3 p-4"><span className="min-w-0 flex-1 break-all font-mono">{url}</span><Copy text={url} label="Copy link" /><Qr url={url} name="your link page" /><a className="btn btn-small" href="/links" target="_blank" rel="noreferrer">Open</a></div>
      <div className="grid gap-5"><Switch title="Show the page" text="It isn't in the menu, and Google is asked not to list it. People reach it from your bio." on={page.on} onChange={(on) => change((d) => { d.on = on; })} />
        <Text label="Title" value={page.title} onChange={(v) => change((d) => { d.title = v; })} /><label><span className="label">A few words about you</span><textarea rows={2} maxLength={300} className="field" value={page.about} onChange={(e) => change((d) => { d.about = e.target.value; })} /></label>
        <Picture label="Your picture" value={page.photo} note="A square one is best. Without it, your logo shows." onChange={(v) => change((d) => { d.photo = v; })} /></div>
      <section><h2 className="mb-3 text-lg">Links</h2>
        {page.items.length === 0 && <p className="panel mb-3 px-6 py-8 text-center text-muted">No links yet. Add your first one below.</p>}
        <ul className="grid gap-3">{page.items.map((item, i) => (
          <li key={i} className="panel"><div className="flex items-center gap-3 p-3"><button type="button" aria-expanded={open === i} className="min-w-0 flex-1 text-left" onClick={() => setOpen(open === i ? null : i)}><span className="block truncate font-semibold">{item.title || "New link"}</span><span className="block truncate font-mono text-sm text-low">{item.url}</span></button><Arrows name={item.title} index={i} count={page.items.length} onMove={(to) => { change((d) => { d.items.splice(to, 0, ...d.items.splice(i, 1)); }); setOpen(null); }} /><input type="checkbox" role="switch" aria-label={`Show ${item.title}`} className="switch" checked={item.on} onChange={(e) => change((d) => { d.items[i]!.on = e.target.checked; })} /></div>
            {open === i && <div className="grid gap-4 border-t border-line p-4"><Text label="Title" value={item.title} onChange={(v) => change((d) => { d.items[i]!.title = v; })} /><Text label="Text (optional)" value={item.text} onChange={(v) => change((d) => { d.items[i]!.text = v; })} /><Text label="Link" value={item.url} placeholder="https://" onChange={(v) => change((d) => { d.items[i]!.url = v; })} /><Picture label="Picture (optional)" value={item.image} note="A square one is best." onChange={(v) => change((d) => { d.items[i]!.image = v; })} /><div><button type="button" className="btn btn-small" onClick={() => { change((d) => { d.items.splice(i, 1); }); setOpen(null); }}>Remove this link</button></div></div>}</li>
        ))}</ul>
        <div className="mt-4 flex flex-wrap gap-3"><button type="button" className="btn btn-main" onClick={() => add({ title: "", url: "", image: "", text: "" })}>Add a link</button>
          {ready.length > 0 && <select aria-label="Add something you already have" className="field w-auto max-w-full" value="" onChange={(e) => { const item = ready[Number(e.target.value)]; if (item) add(item); }}><option value="">Add a course, product or payment link</option>{ready.map((r, i) => <option key={r.url} value={i}>{r.title}</option>)}</select>}</div>
      </section>
      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-line bg-canvas py-4"><button type="button" className="btn btn-main" disabled={busy || !dirty} onClick={async () => { if ((await act("/api/admin/links", page, "PUT", "Saved. It's live.")).ok) setDirty(false); }}>Save</button><Note note={note} /></div>
    </div>
  );
}

const KINDS = { whatsapp: "WhatsApp", telegram: "Telegram" } as const;

/** The groups the owner already runs on WhatsApp and Telegram. */
export function Invites({ initial }: { initial: Invite[] }) {
  const { act, busy, note, setNote } = useAct(), [list, setList] = useState(initial), [dirty, setDirty] = useState(false);
  const change = (edit: (d: Invite[]) => void) => { setList((old) => { const next = structuredClone(old); edit(next); return next; }); setDirty(true); setNote(null); };
  return (
    <section className="panel mb-8 p-5"><h2 className="text-lg">Your WhatsApp and Telegram groups</h2><p className="mt-1 text-sm text-muted">Paste the invite link of a group or channel you already run. People see it on your <a className="link" href="/community" target="_blank" rel="noreferrer">community page</a> and join in one tap.</p>
      <ul className="mt-4 grid gap-3">{list.map((g, i) => (
        <li key={i} className="grid items-center gap-3 border border-line p-3 sm:grid-cols-[9rem_1fr_auto]">
          <select aria-label={`Kind of group ${i + 1}`} className="field" value={g.kind} onChange={(e) => change((d) => { d[i]!.kind = e.target.value as Invite["kind"]; })}>{Object.entries(KINDS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
          <input aria-label={`Name of group ${i + 1}`} className="field" maxLength={100} placeholder="Name people see" value={g.title} onChange={(e) => change((d) => { d[i]!.title = e.target.value; })} />
          <span className="flex items-center gap-3"><Arrows name={g.title} index={i} count={list.length} onMove={(to) => change((d) => { d.splice(to, 0, ...d.splice(i, 1)); })} /><input type="checkbox" role="switch" aria-label={`Show ${g.title}`} className="switch" checked={g.on} onChange={(e) => change((d) => { d[i]!.on = e.target.checked; })} /></span>
          <input aria-label={`Invite link of group ${i + 1}`} className="field font-mono text-sm sm:col-span-2" placeholder={g.kind === "whatsapp" ? "https://chat.whatsapp.com/…" : "https://t.me/…"} value={g.url} onChange={(e) => change((d) => { d[i]!.url = e.target.value; })} />
          <span className="flex gap-2">{/^https:/.test(g.url) && <a className="btn btn-small" href={g.url} target="_blank" rel="noreferrer">Open</a>}<button type="button" className="btn btn-small" onClick={() => change((d) => { d.splice(i, 1); })}>Remove</button></span>
          <input aria-label={`About group ${i + 1}`} className="field sm:col-span-3" maxLength={200} placeholder="A few words about it (optional)" value={g.about} onChange={(e) => change((d) => { d[i]!.about = e.target.value; })} />
        </li>
      ))}</ul>
      <div className="mt-4 flex flex-wrap items-center gap-3">{(Object.keys(KINDS) as Invite["kind"][]).map((kind) => <button key={kind} type="button" className="btn btn-small" onClick={() => change((d) => { d.push({ kind, title: "", about: "", url: "", on: true }); })}>Add {KINDS[kind]}</button>)}
        {(dirty || list.length > 0) && <button type="button" className="btn btn-small btn-main px-5" disabled={busy || !dirty} onClick={async () => { if ((await act("/api/admin/links", { invites: list }, "POST", "Saved. They are on your community page.")).ok) setDirty(false); }}>Save</button>}<Note note={note} /></div>
    </section>
  );
}
