/* The form on /community. */
"use client";

import { useState, type FormEvent } from "react";
import { FIELDS, PROFESSIONS, type Profession } from "@/lib/community";
import { send } from "@/lib/send";
import type { SiteContent } from "@/lib/site-content";
import { Icon } from "./ui";

export function CommunityForm({ links }: { links: SiteContent["links"] }) {
  const [profession, setProfession] = useState<Profession | "">("");
  const [joined, setJoined] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries([...new FormData(event.currentTarget)].filter(([, value]) => value !== ""));
    setBusy(true);
    const reply = await send("/api/community", form);
    setBusy(false);
    setError(reply.ok ? "" : reply.message);
    if (reply.ok) setJoined(String(form.name).trim());
  }

  if (joined) {
    const whatsapp = profession === "student" ? links.students : links.professionals;
    return (
      <div role="status" className="build">
        <h2 className="text-[1.5rem]">Welcome, {joined}</h2>
        <p className="mb-6 mt-2 text-muted">You&apos;re on the list. Now join both, so you don&apos;t miss anything.</p>
        {whatsapp && <a className="btn btn-main mb-3 flex w-full" href={whatsapp} target="_blank" rel="noopener"><Icon name="whatsapp" />Follow the WhatsApp channel</a>}
        {links.telegram && <a className="btn flex w-full" href={links.telegram} target="_blank" rel="noopener"><Icon name="telegram" />Join us on Telegram</a>}
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="relative grid gap-4" data-still>
      <h2 className="mb-1 text-[1.5rem]">Tell us about you</h2>
      <label><span className="label">Full name</span><input name="name" required minLength={2} maxLength={80} autoComplete="name" className="field" /></label>
      <label><span className="label">Email</span><input name="email" type="email" required maxLength={200} autoComplete="email" placeholder="you@example.com" className="field" /></label>
      <label><span className="label">WhatsApp number (optional)</span><input name="phone" type="tel" maxLength={24} pattern="[+0-9 ()\-]{7,24}" title="Digits, spaces and + only" autoComplete="tel" placeholder="+91 98765 43210" className="field" /><span className="mt-1.5 block text-sm text-low">We only use it to help you if you ask for support.</span></label>
      <label><span className="label">What do you do?</span>
        <select name="profession" required value={profession} onChange={(e) => setProfession(e.target.value as Profession)} className="field"><option value="" disabled>Choose one</option>{Object.entries(PROFESSIONS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
      </label>
      {profession === "working_professional" && (
        <label className="fade"><span className="label">Your field</span>
          <select name="category" required defaultValue="" className="field"><option value="" disabled>Choose one</option>{Object.entries(FIELDS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
        </label>
      )}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute size-px opacity-0" />
      {error && <p role="alert" className="text-sm text-warn">{error}</p>}
      <button className="btn btn-main mt-1" disabled={busy}>{busy ? "Joining…" : "Join the community"}</button>
      <p className="text-sm text-low">We&apos;ll email you about the community and our courses. Ask us to stop at any time. <a className="link" href="/policies#privacy">Privacy</a></p>
    </form>
  );
}
