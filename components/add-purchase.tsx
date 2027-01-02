/* Adds an older purchase to an account, using its payment ID. */
"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { send } from "@/lib/send";

/** For someone who paid before they made an account. Their receipt shows the purchase is theirs. */
export function AddPurchase({ confirmed }: { confirmed: boolean }) {
  const router = useRouter();
  const [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const form = event.currentTarget, reply = await send("/api/auth/purchase", { payment: new FormData(form).get("payment") });
    setBusy(false);
    setNote(reply.ok ? "Added to your account." : reply.message);
    if (reply.ok) { form.reset(); router.refresh(); }
  }
  return (
    <form onSubmit={submit} className="panel mt-12 grid gap-3 p-5">
      <label><span className="font-semibold">{confirmed ? "Paid for something that isn't here?" : "Bought something before you made this account?"}</span><span className="mb-3 mt-1 block text-sm text-muted">Enter the payment ID from the receipt Razorpay emailed you.</span>
        <input name="payment" required placeholder="pay_…" className="field max-w-sm font-mono" /></label>
      <div className="flex flex-wrap items-center gap-4"><button className="btn" disabled={busy}>{busy ? "Checking…" : "Add it"}</button><p role="status" className="text-sm text-muted">{note}</p></div>
    </form>
  );
}
