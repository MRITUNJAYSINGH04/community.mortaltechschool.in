/* Admin: give somebody free access, a discount or their own price, and the buttons beside each learner. */
"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CURRENCIES, format } from "@/lib/pricing";
import { send } from "@/lib/send";
import { Copy } from "./copy";
import { Note } from "./note";
import { useAct } from "./use-act";

const WAYS = { free: "Free access", percent: "A discount", price: "Their own price" } as const;
type Way = keyof typeof WAYS;
export type OfferRow = { id: string; email: string; product: string; percent: number | null; amount: number | null; currency: string; bought: boolean };

/** Opens something for one person: for free, for less, or at a price of their own. */
export function GrantForm({ products, offers, site }: { products: { id: string; title: string }[]; offers: OfferRow[]; site: string }) {
  const { act, busy, note, setNote } = useAct(), [way, setWay] = useState<Way>("free"), [link, setLink] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget, data = new FormData(form), who = String(data.get("email")), number = Number(data.get("number"));
    setLink("");
    const offer = way === "free" ? undefined : { percent: way === "percent" ? number : null, amount: way === "price" ? number : null, currency: String(data.get("currency") ?? "INR") };
    const reply = await act<{ id?: string }>("/api/admin/access", { email: who, productId: data.get("product"), offer });
    if (!reply.ok) return;
    setNote({ bad: false, text: offer ? `Done. Share this link with ${who}. They sign in with that email and see their price.` : `${who} now has access for free. They sign in with that email.` });
    setLink(offer && reply.data.id ? `${site}/offer/${reply.data.id}` : `${site}/login`);
    form.reset();
  }
  return (
    <>
      <form onSubmit={submit} className="grid gap-4">
        <div className="flex flex-wrap gap-4"><label className="min-w-0 flex-1 basis-56"><span className="label">Student&apos;s email</span><input name="email" type="email" required className="field" /></label>
          <label className="min-w-0 flex-1 basis-56"><span className="label">Course or product</span><select name="product" className="field">{products.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label></div>
        <div className="flex flex-wrap items-end gap-4">
          <div role="group" aria-label="Price for this person" className="flex flex-wrap pl-px pt-px">{(Object.keys(WAYS) as Way[]).map((id) => <button key={id} type="button" aria-pressed={way === id} className="chip" onClick={() => setWay(id)}>{WAYS[id]}</button>)}</div>
          {way === "percent" && <label className="w-36"><span className="label">Discount (%)</span><input key="percent" name="number" type="number" required min={1} max={99} step={1} placeholder="75" className="field font-mono" /></label>}
          {way === "price" && <><label className="w-40"><span className="label">They pay</span><input key="price" name="number" type="number" required min={1} step="0.01" placeholder="800" className="field font-mono" /></label><label className="w-28"><span className="label">Currency</span><select name="currency" className="field">{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label></>}
          <button className="btn btn-main" disabled={busy}>{way === "free" ? "Give access" : "Make the link"}</button>
        </div>
        {way === "price" && <p className="text-sm text-muted">It can be lower or higher than the usual price.</p>}
      </form>
      <div className="mt-4 flex flex-wrap items-center gap-3 empty:hidden"><Note note={note} />{link && <><span className="break-all font-mono text-sm">{link}</span><Copy text={link} label="Copy link" /></>}</div>
      {offers.length > 0 && (
        <details className="mt-5 border-t border-line pt-4"><summary className="font-semibold">Prices made for people ({offers.length})</summary>
          <ul className="mt-3 grid gap-2.5">{offers.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm"><span className="min-w-0 flex-1 basis-60"><span className="font-semibold">{o.email}</span><span className="block text-muted">{o.product}</span></span><span className="font-mono">{o.percent ? `${o.percent}% off` : format(o.amount!, o.currency)}</span><span className={o.bought ? "text-ok" : "text-low"}>{o.bought ? "Bought" : "Not bought yet"}</span><Copy text={`${site}/offer/${o.id}`} label="Copy link" /><button type="button" className="btn btn-small" disabled={busy} onClick={() => confirm(`Remove the price for ${o.email}? They will see the usual price again.`) && act("/api/admin/access", { id: o.id }, "DELETE")}>Remove<span className="sr-only"> the price for {o.email}</span></button></li>
          ))}</ul></details>
      )}
    </>
  );
}

export function AccessButton({ id, email, revoked }: { id: string; email: string; revoked: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  return (
    <>
      <button type="button" className="btn btn-small w-24" onClick={async () => {
        if (!revoked && !confirm(`Remove access for ${email}? You can restore it later.`)) return;
        const reply = await send("/api/admin/access", { id, revoked: !revoked }, "PATCH");
        setError(reply.ok ? "" : reply.message);
        router.refresh();
      }}>{revoked ? "Restore" : "Remove"}<span className="sr-only"> access for {email}</span></button>
      {revoked && <span className="ml-2 text-warn">Removed</span>}
      {error && <span role="alert" className="ml-2 text-warn">{error}</span>}
    </>
  );
}

export function BlockButton({ id, email, blocked }: { id: string; email: string; blocked: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  return (
    <>
      <button type="button" className="btn btn-small text-ink" onClick={async () => {
        if (!blocked && !confirm(`Block ${email}? They lose access to everything until you unblock them.`)) return;
        const reply = await send("/api/admin/users", { id, blocked: !blocked }, "PATCH");
        setError(reply.ok ? "" : reply.message);
        router.refresh();
      }}>{blocked ? "Unblock" : "Block"}<span className="sr-only"> {email}</span></button>
      {error && <span role="alert" className="text-warn">{error}</span>}
    </>
  );
}

/** Issues a certificate before the pass mark, for someone the admin knows has finished. */
export function CertificateButton({ id, email, name, title }: { id: string; email: string; name: string; title: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reply = await send("/api/admin/certificates", { id, name: new FormData(event.currentTarget).get("name") });
    if (!reply.ok) return setError(reply.message);
    setOpen(false);
    router.refresh();
  }
  if (!open) return <button type="button" className="btn btn-small" onClick={() => setOpen(true)}>Issue certificate<span className="sr-only"> to {email} for {title}</span></button>;
  return (
    <form onSubmit={submit} className="order-last flex w-full flex-wrap items-end gap-3 border border-gold/45 p-4">
      <label className="min-w-0 flex-1 basis-56"><span className="label">Name on the certificate</span><input name="name" required minLength={2} maxLength={80} defaultValue={name} className="field" autoFocus /></label>
      <button className="btn btn-main">Issue it</button><button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button>
      <p className="w-full text-muted">Only do this for someone who has met the course&apos;s requirements. The certificate has a public page that says so, and the name can&apos;t be changed afterwards.</p>
      {error && <p role="alert" className="w-full text-warn">{error}</p>}
    </form>
  );
}

/** For someone who wrote in because they can't get in, or whose email nobody has checked. */
export function AccountButtons({ id, who, unconfirmed }: { id: string; who: string; unconfirmed: boolean }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  return (
    <>
      {unconfirmed && <button type="button" className="btn btn-small text-ink" onClick={async () => {
        if (!confirm(`Confirm that ${who} is really this person? They will see everything bought with that email.`)) return;
        const reply = await send("/api/admin/users", { id, confirm: true }, "PATCH");
        setNote(reply.ok ? "Confirmed." : reply.message);
        router.refresh();
      }}>Confirm account<span className="sr-only"> of {who}</span></button>}
      <button type="button" className="btn btn-small text-ink" onClick={async () => {
        if (!confirm(`Give ${who} a new password? Their old one stops working. Only do this once you know it's them.`)) return;
        const reply = await send<{ password: string }>("/api/admin/users", { id });
        setNote(reply.ok ? `New password: ${reply.data.password} (shown only now)` : reply.message);
      }}>New password<span className="sr-only"> for {who}</span></button>
      {note && <span role="status" className="w-full break-all font-mono text-ink">{note}</span>}
    </>
  );
}
