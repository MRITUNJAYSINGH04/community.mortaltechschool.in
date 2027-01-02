"use client";

import { useRef, useState, type FormEvent } from "react";
import { Note } from "./note";
import { useAct } from "./use-act";

/** For words a student already sent on WhatsApp, Google or anywhere else. */
export function AddReview({ products, productId }: { products?: { id: string; title: string }[]; productId?: string }) {
  const { act, busy, note } = useAct(), form = useRef<HTMLFormElement>(null), [open, setOpen] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const d = new FormData(event.currentTarget), text = (key: string) => String(d.get(key) ?? "");
    if ((await act("/api/admin/reviews", { productId: productId ?? text("productId"), name: text("name"), stars: Number(text("stars")), body: text("body"), source: text("source").trim(), real: d.get("real") === "on" })).ok) form.current?.reset();
  }
  if (!open) return <button type="button" className="btn btn-main" onClick={() => setOpen(true)}>Add a review</button>;
  return (
    <form ref={form} onSubmit={submit} className="panel grid w-full gap-4 p-5 sm:grid-cols-2">
      {products && <label className="sm:col-span-2"><span className="label">About</span><select name="productId" className="field">{products.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>}
      <label><span className="label">Student&apos;s name</span><input name="name" required maxLength={60} className="field" /></label>
      <label><span className="label">Stars</span><select name="stars" className="field" defaultValue="5">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
      <label className="sm:col-span-2"><span className="label">What they wrote</span><textarea name="body" required rows={3} maxLength={1500} className="field" /></label>
      <label className="sm:col-span-2"><span className="label">Link to the original (optional)</span><input name="source" type="url" className="field" placeholder="https://…" /></label>
      <label className="flex cursor-pointer gap-3 sm:col-span-2"><input name="real" type="checkbox" required className="mt-1 size-4 shrink-0 accent-signal" />A real student wrote this, and agreed to have it shown here.</label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2"><button className="btn btn-main" disabled={busy}>Add it</button><button type="button" className="btn" onClick={() => setOpen(false)}>Close</button><Note note={note} /></div>
    </form>
  );
}
