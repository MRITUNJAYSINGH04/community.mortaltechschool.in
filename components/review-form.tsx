/* Lets a student review what they have. */
"use client";

import { useState, type FormEvent } from "react";
import { send } from "@/lib/send";
import { Icon } from "./ui";

/** For someone who has the course. The teacher reads it before it shows. */
export function ReviewForm({ productId, title, name, mine }: { productId: string; title: string; name: string; mine: { stars: number; body: string; status: string } | null }) {
  const [stars, setStars] = useState(mine?.stars ?? 0);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const reply = await send("/api/reviews", { productId, name: form.get("name"), stars, body: form.get("body") });
    setBusy(false);
    setNote(reply.ok ? "Thank you. It will show on the course page once it's approved." : reply.message);
  }
  return (
    <details className="panel mt-8">
      <summary className="flex min-h-14 items-center justify-between gap-4 px-5 font-semibold">{mine ? "Change your review" : `Review ${title}`}<Icon name="chevron" className="chevron size-[18px]" /></summary>
      <form onSubmit={submit} className="grid gap-4 border-t border-line p-5">
        <fieldset><legend className="label">Your rating</legend><div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="cursor-pointer"><input type="radio" name="stars" value={n} checked={stars === n} onChange={() => setStars(n)} className="peer sr-only" /><span className="sr-only">{n} {n === 1 ? "star" : "stars"}</span><svg viewBox="0 0 24 24" aria-hidden="true" className={`size-9 rounded peer-focus-visible:outline-2 peer-focus-visible:outline-signal ${n <= stars ? "text-gold" : "text-edge"}`}><path fill="currentColor" d="m12 2.800 2.800 5.900 6.500.800-4.800 4.500 1.300 6.400L12 17.200l-5.800 3.200 1.300-6.400L2.700 9.500l6.500-.800z" /></svg></label>
        ))}</div></fieldset>
        <label><span className="label">Name to show</span><input name="name" required minLength={2} maxLength={60} defaultValue={name} className="field max-w-sm" /></label>
        <label><span className="label">What should others know? (optional)</span><textarea name="body" rows={4} maxLength={1500} defaultValue={mine?.body} className="field" /></label>
        <div className="flex flex-wrap items-center gap-4"><button className="btn btn-main" disabled={!stars || busy}>{busy ? "Sending…" : "Send review"}</button><p role="status" className="text-sm text-muted">{note || (mine && { waiting: "Yours is waiting for approval.", shown: "Yours is on the course page.", hidden: "" }[mine.status])}</p></div>
      </form>
    </details>
  );
}
