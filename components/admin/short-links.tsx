/* Admin: makes and lists short links. */
"use client";

import { useState, type FormEvent } from "react";
import { Copy } from "./copy";
import { Note } from "./note";
import { Qr } from "./qr";
import { useAct } from "./use-act";

type Row = { code: string; url: string; title: string; clicks: number; last: string };
const BLANK = { url: "", code: "", title: "" }, API = "/api/admin/short-links";

/** Long links in, short links on our own domain out. */
export function ShortLinks({ site, links }: { site: string; links: Row[] }) {
  const { act, busy, note, setNote } = useAct(), [form, setForm] = useState(BLANK), [made, setMade] = useState(""), [editing, setEditing] = useState<string | null>(null);
  const host = site.replace(/^https?:\/\//, ""), address = (code: string) => `${site}/${code}`;

  async function make(event: FormEvent) {
    event.preventDefault();
    const reply = await act<{ code: string }>(API, form);
    if (!reply.ok) return;
    setMade(reply.data.code);
    setForm(BLANK);
  }
  return (
    <div className="grid max-w-4xl grid-cols-[minmax(0,1fr)] gap-8">
      <form onSubmit={make} className="panel grid grid-cols-[minmax(0,1fr)] gap-4 p-5">
        <label><span className="label">Long link</span><input className="field font-mono" required maxLength={4000} placeholder="https://www.linkedin.com/posts/…" value={form.url} onChange={(e) => { setForm({ ...form, url: e.target.value }); setNote(null); }} /></label>
        <div className="grid gap-4 sm:grid-cols-2"><Word host={host} value={form.code} onChange={(code) => setForm({ ...form, code })} /><label><span className="label">Name, only you see it (optional)</span><input className="field" maxLength={100} placeholder="LinkedIn post about phishing" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label></div>
        <div className="flex flex-wrap items-center gap-3"><button className="btn btn-main" disabled={busy}>Make it short</button><Note note={note?.bad && !editing ? note : null} /></div>
        {made && <div role="status" className="flex flex-wrap items-center gap-3 border border-signal p-4"><span className="min-w-0 flex-1 break-all font-mono text-lg font-semibold">{host}/{made}</span><Copy key={made} text={address(made)} label="Copy link" className="btn btn-small btn-main" /><Qr url={address(made)} name={made} /></div>}
      </form>
      <section><h2 className="mb-3 text-lg">Your short links</h2>
        {links.length === 0 ? <p className="panel px-6 py-10 text-center text-muted">None yet. Paste a long link above.</p> : <ul className="panel divide-y divide-line">{links.map((l) => (
          <li key={l.code} className="p-4"><div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <div className="min-w-0 flex-1 basis-64"><p className="break-all font-mono font-semibold">{host}/{l.code}</p><p className="truncate text-sm text-low">{l.title && <span className="text-muted">{l.title}, </span>}{l.url}</p></div>
            <p className="w-28 text-sm"><span className="font-mono">{l.clicks.toLocaleString("en-IN")}</span> {l.clicks === 1 ? "click" : "clicks"}{l.last && <span className="block text-xs text-low">Last {l.last}</span>}</p>
            <div className="flex flex-wrap gap-2"><Copy text={address(l.code)} /><Qr url={address(l.code)} name={l.code} /><button type="button" className="btn btn-small" aria-expanded={editing === l.code} onClick={() => { setNote(null); setEditing(editing === l.code ? null : l.code); }}>Edit</button></div>
          </div>
          {editing === l.code && <Edit host={host} link={l} busy={busy} onSave={async (next) => { if ((await act(API, { ...next, from: l.code }, "PUT")).ok) setEditing(null); }} onDelete={async () => { if (confirm(`Delete ${host}/${l.code}? Anyone who opens it after this gets an error page.`) && (await act(API, { from: l.code }, "DELETE")).ok) { setEditing(null); if (made === l.code) setMade(""); } }}><Note note={note} /></Edit>}</li>
        ))}</ul>}
      </section>
    </div>
  );
}

const Word = ({ host, value, onChange, hint = "451" }: { host: string; value: string; onChange: (code: string) => void; hint?: string }) => (
  <label><span className="label">Your own word (optional)</span><span className="flex items-center gap-2"><span className="shrink-0 font-mono text-sm text-low">{host}/</span><input className="field min-w-0 font-mono" maxLength={40} placeholder={hint} value={value} onChange={(e) => onChange(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-"))} /></span><span className="mt-1 block text-sm text-low">Leave it empty and you get a short number.</span></label>
);

function Edit({ host, link, busy, onSave, onDelete, children }: { host: string; link: Row; busy: boolean; onSave: (next: typeof BLANK) => void; onDelete: () => void; children: React.ReactNode }) {
  const [form, setForm] = useState({ url: link.url, code: link.code, title: link.title });
  return (
    <form className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 border-t border-line pt-4" onSubmit={(e) => { e.preventDefault(); onSave(form); }}>
      <label><span className="label">Long link</span><input className="field font-mono" required maxLength={4000} value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} /></label>
      <div className="grid gap-4 sm:grid-cols-2"><Word host={host} value={form.code} hint={link.code} onChange={(code) => setForm({ ...form, code })} /><label><span className="label">Name, only you see it (optional)</span><input className="field" maxLength={100} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label></div>
      {form.code !== link.code && <p className="text-sm text-warn">The old address {host}/{link.code} stops working when you save.</p>}
      <div className="flex flex-wrap items-center gap-3"><button className="btn btn-small btn-main px-5" disabled={busy}>Save</button><button type="button" className="btn btn-small" disabled={busy} onClick={onDelete}>Delete</button>{children}</div>
    </form>
  );
}
