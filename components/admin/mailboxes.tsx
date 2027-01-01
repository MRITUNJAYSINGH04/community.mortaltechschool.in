/* Admin: connects mailboxes. */
"use client";

import { useState, type FormEvent } from "react";
import type { Mailbox } from "@/lib/mailbox";
import { Note } from "./note";
import { useAct } from "./use-act";

const KINDS = [["gmail", "Gmail"], ["outlook", "Outlook or Hotmail"], ["yahoo", "Yahoo"], ["zoho", "Zoho (India)"], ["hostinger", "Hostinger"], ["other", "Another provider"]] as const;

export function Mailboxes({ boxes, outlook, owner }: { boxes: Mailbox[]; outlook: boolean; owner: boolean }) {
  const { act, busy, note } = useAct();
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>("gmail");
  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget, data = Object.fromEntries(new FormData(form));
    if ((await act("/api/admin/mailboxes", { ...data, kind, ...(kind === "other" && { port: Number(data.port) }) }, "POST", "Connected.")).ok) form.reset();
  }
  return (
    <details className="panel mt-8" open={boxes.length === 0}>
      <summary className="flex min-h-14 items-center px-5 font-semibold">{boxes.length ? "Mailboxes" : "Connect a mailbox"}</summary>
      <div className="grid gap-6 border-t border-line p-5">
        {boxes.length > 0 && <ul className="grid gap-3">{boxes.map((b) => (
          <li key={b.id} className="flex flex-wrap items-center gap-x-5 gap-y-2"><span className="min-w-0 flex-1 basis-56 break-all font-semibold">{b.address}{b.sends && <span className="block text-sm font-normal text-muted">Sends the site&apos;s receipts and sign-in codes</span>}</span>
            {owner && !b.sends && <button type="button" className="btn btn-small" disabled={busy} onClick={() => act("/api/admin/mailboxes", { id: b.id }, "PATCH")}>Send the site&apos;s mail from this<span className="sr-only"> {b.address}</span></button>}
            <button type="button" className="btn btn-small text-muted" disabled={busy} onClick={() => confirm(`Disconnect ${b.address}? Your mail isn't touched.`) && act("/api/admin/mailboxes", { id: b.id }, "DELETE")}>Disconnect<span className="sr-only"> {b.address}</span></button></li>
        ))}</ul>}
        <form onSubmit={connect} className="grid gap-4">
          <label className="max-w-sm"><span className="label">{boxes.length ? "Add another" : "Who is your mail with?"}</span><select className="field" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>{KINDS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
          {kind === "outlook" ? (outlook
            ? <div><a className="btn btn-main" href="/api/admin/connect/outlook">Continue with Microsoft</a></div>
            : <p className="text-muted">Outlook only allows its own sign-in page, which needs a free Microsoft app first. The owner sets it up under Settings, then Connections.</p>) : (
            <>
              {kind === "gmail" && <p className="max-w-2xl text-muted">Gmail needs an app password, not your usual one. Turn on 2-Step Verification, then make one at <a className="link text-ink" href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">myaccount.google.com/apppasswords</a> and paste the 16 letters here.</p>}
              {kind === "yahoo" && <p className="max-w-2xl text-muted">Yahoo needs an app password. Make one under Account security in your Yahoo account.</p>}
              <div className="grid gap-4 sm:grid-cols-2"><label><span className="label">Email address</span><input name="address" type="email" required autoComplete="off" className="field" /></label><label><span className="label">{kind === "gmail" || kind === "yahoo" ? "App password" : "Password"}</span><input name="password" type="password" required autoComplete="off" className="field" /></label></div>
              {kind === "other" && <div className="grid gap-4 sm:grid-cols-[1fr_1fr_8rem]"><label><span className="label">Incoming server (IMAP)</span><input name="imap" required placeholder="imap.example.com" className="field" /></label><label><span className="label">Outgoing server (SMTP)</span><input name="smtp" required placeholder="smtp.example.com" className="field" /></label><label><span className="label">Port</span><select name="port" className="field"><option>465</option><option>587</option></select></label></div>}
              <div className="flex flex-wrap items-center gap-4"><button className="btn btn-main" disabled={busy}>{busy ? "Checking…" : "Connect"}</button></div>
            </>
          )}
          <Note note={note} />
        </form>
      </div>
    </details>
  );
}
