/* Admin: makes and lists payment links. */
"use client";

import { useState, type FormEvent } from "react";
import type { PayLink, PayLinkInput } from "@/lib/pay-links";
import { CURRENCIES, format } from "@/lib/pricing";
import { Switch } from "./choices";
import { Copy } from "./copy";
import { Text } from "./fields";
import { Note } from "./note";
import { Qr } from "./qr";
import { useAct } from "./use-act";

const slugFrom = (title: string, tail: string) => `${title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50)}-${tail}`.replace(/^-/, "");
const empty = (): PayLinkInput => ({ id: null, slug: "", title: "", about: "", amount: null, currency: "INR", payer: {}, askPhone: false, maxUses: null, expiresAt: null, thanks: {} });
/** The last moment of a day in India. */
const endOf = (day: string) => (day ? new Date(`${day}T23:59:59+05:30`).toISOString() : null);
const dayOf = (at: string | null) => (at ? new Date(at).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) : "");

export function PayLinks({ links, site }: { links: PayLink[]; site: string }) {
  const { act, busy, note } = useAct(), [draft, setDraft] = useState<PayLinkInput | null>(null);
  return (
    <>
      {draft ? <LinkForm key={draft.id ?? "new"} start={draft} site={site} onClose={() => setDraft(null)} /> : <button type="button" className="btn btn-main mb-6" onClick={() => setDraft(empty())}>New payment link</button>}
      <div className="mb-3 empty:hidden"><Note note={note} /></div>
      {links.length === 0 && !draft && <p className="panel px-6 py-10 text-center text-muted">No payment links yet.</p>}
      <ul className="grid gap-4">{links.map((l) => {
        const url = `${site}/pay/${l.slug}`, over = (l.expiresAt && new Date(l.expiresAt) < new Date()) || (l.maxUses !== null && l.paid >= l.maxUses);
        return (
          <li key={l.id} className="panel p-5">
            <div className="flex flex-wrap items-start gap-x-6 gap-y-2"><div className="min-w-0 flex-1 basis-60"><p className="text-lg font-semibold">{l.title}</p><p className="break-all font-mono text-sm text-low">{url}</p>{l.payer.name && <p className="text-sm text-muted">For {l.payer.name}</p>}</div>
              <div><p className="font-mono text-lg">{l.amount === null ? `Any amount (${l.currency})` : format(l.amount, l.currency)}</p><p className="text-sm text-muted">{l.paid === 0 ? "Not paid yet" : `Paid ${l.paid} ${l.paid === 1 ? "time" : "times"}, ${format(l.total, l.currency)}`}</p></div>
              <span className={`text-sm font-semibold ${!l.active || over ? "text-low" : "text-ok"}`}>{!l.active ? "Off" : over ? "Finished" : "On"}</span></div>
            <div className="mt-4 flex flex-wrap gap-2"><Copy text={url} label="Copy link" /><a className="btn btn-small" href={`https://wa.me/?text=${encodeURIComponent(`${l.title}: ${url}`)}`} target="_blank" rel="noreferrer">Send on WhatsApp</a><Qr url={url} name={l.title} /><a className="btn btn-small" href={url} target="_blank" rel="noreferrer">Open</a>
              <button type="button" className="btn btn-small" onClick={() => { setDraft({ id: l.id, slug: l.slug, title: l.title, about: l.about, amount: l.amount, currency: l.currency, payer: l.payer, askPhone: l.askPhone, maxUses: l.maxUses, expiresAt: l.expiresAt, thanks: l.thanks }); scrollTo({ top: 0 }); }}>Edit</button>
              <button type="button" className="btn btn-small" disabled={busy} onClick={() => act("/api/admin/pay-links", { id: l.id, active: !l.active }, "PATCH")}>{l.active ? "Turn off" : "Turn on"}</button>
              <button type="button" className="btn btn-small text-muted" disabled={busy} onClick={() => confirm(`Delete the payment link “${l.title}”? The link stops working. Payments already made stay under Orders.`) && act("/api/admin/pay-links", { id: l.id }, "DELETE")}>Delete</button></div>
          </li>
        );
      })}</ul>
    </>
  );
}

function LinkForm({ start, site, onClose }: { start: PayLinkInput; site: string; onClose: () => void }) {
  const { act, busy, note } = useAct(), [l, setL] = useState(start), [any, setAny] = useState(start.id !== null && start.amount === null), [made, setMade] = useState(""), [tail] = useState(() => Math.random().toString(36).slice(2, 7));
  const set = (part: Partial<PayLinkInput>) => setL((old) => ({ ...old, ...part }));
  // A few random letters at the end, so nobody finds somebody else's payment page by guessing.
  const slug = l.slug || slugFrom(l.title, tail);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const reply = await act<{ slug: string }>("/api/admin/pay-links", { ...l, slug, amount: any ? null : l.amount });
    if (reply.ok) setMade(`${site}/pay/${reply.data.slug}`);
  }
  if (made) return <div className="panel mb-6 grid gap-4 p-5" role="status"><p className="text-lg font-semibold">Your payment link is ready</p><p className="break-all font-mono">{made}</p><div className="flex flex-wrap gap-3"><Copy text={made} label="Copy link" className="btn btn-main" /><Qr url={made} name={l.title} /><button type="button" className="btn" onClick={onClose}>Done</button></div></div>;
  return (
    <form onSubmit={submit} className="panel mb-6 grid gap-5 p-5">
      <h2 className="text-lg">{l.id ? "Edit the payment link" : "New payment link"}</h2>
      <Text label="What is it for?" value={l.title} placeholder="One-to-one mentoring, January" onChange={(title) => set({ title })} />
      <div className="grid items-end gap-5 sm:grid-cols-[1fr_9rem]">
        <label><span className="label">Amount</span><input type="number" min={1} step="0.01" required={!any} disabled={any} className="field font-mono disabled:opacity-50" value={any ? "" : l.amount ?? ""} onChange={(e) => set({ amount: e.target.value ? Number(e.target.value) : null })} /></label>
        <label><span className="label">Currency</span><select className="field" value={l.currency} onChange={(e) => set({ currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="flex cursor-pointer items-center gap-3 sm:col-span-2"><input type="checkbox" className="size-4 accent-signal" checked={any} onChange={(e) => setAny(e.target.checked)} />Let the payer type the amount</label>
      </div>
      <fieldset><legend className="label">From whom? (optional)</legend><div className="grid gap-4 sm:grid-cols-3"><input aria-label="Payer's name" className="field" placeholder="Name" value={l.payer.name ?? ""} onChange={(e) => set({ payer: { ...l.payer, name: e.target.value } })} /><input aria-label="Payer's email" type="email" className="field" placeholder="Email" value={l.payer.email ?? ""} onChange={(e) => set({ payer: { ...l.payer, email: e.target.value } })} /><input aria-label="Payer's phone" type="tel" className="field" placeholder="+91 phone" value={l.payer.phone ?? ""} onChange={(e) => set({ payer: { ...l.payer, phone: e.target.value } })} /></div><p className="mt-1.5 text-sm text-low">Filled in for them on the page. Anyone who has the link can see it.</p></fieldset>
      <label><span className="label">Details (optional)</span><textarea rows={3} maxLength={3000} className="field" value={l.about} onChange={(e) => set({ about: e.target.value })} /></label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label><span className="label">How many can pay</span><input type="number" min={1} className="field font-mono" placeholder="No limit" value={l.maxUses ?? ""} onChange={(e) => set({ maxUses: e.target.value ? Number(e.target.value) : null })} /></label>
        <label><span className="label">Last day to pay</span><input type="date" className="field" value={dayOf(l.expiresAt)} onChange={(e) => set({ expiresAt: endOf(e.target.value) })} /></label>
      </div>
      <Switch title="Ask for a phone number" on={l.askPhone} onChange={(askPhone) => set({ askPhone })} />
      <div className="grid gap-5 sm:grid-cols-2"><Text label="Message after paying (optional)" value={l.thanks.text ?? ""} onChange={(text) => set({ thanks: { ...l.thanks, text } })} /><Text label="Link after paying (optional)" value={l.thanks.link ?? ""} placeholder="https://" onChange={(link) => set({ thanks: { ...l.thanks, link } })} /></div>
      <label><span className="label">Address</span><span className="field flex items-center font-mono text-sm"><span className="shrink-0 text-low max-sm:hidden">{site.replace("https://", "")}/pay/</span><input aria-label="End of the link" className="min-w-0 flex-1 bg-transparent outline-none" value={slug} onChange={(e) => set({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 80) })} /></span></label>
      <div className="flex flex-wrap items-center gap-3"><button className="btn btn-main" disabled={busy}>{l.id ? "Save" : "Make the link"}</button><button type="button" className="btn" onClick={onClose}>Cancel</button><Note note={note} /></div>
    </form>
  );
}
