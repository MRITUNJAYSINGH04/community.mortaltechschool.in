/* Leaves an email on a waitlist. */
"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { send } from "@/lib/send";

export function LeadForm({ interest, button, done }: { interest: string; button: string; done: ReactNode }) {
  const [state, setState] = useState<"idle" | "busy" | "saved">("idle");
  const [error, setError] = useState("");
  const id = useId();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setState("busy");
    const reply = await send("/api/leads", { email: form.get("email"), website: form.get("website"), interest });
    setError(reply.ok ? "" : reply.message);
    setState(reply.ok ? "saved" : "idle");
  }

  if (state === "saved") return <div role="status">{done}</div>;
  return (
    <form onSubmit={submit} className="relative">
      <label htmlFor={id} className="label">Email</label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input id={id} name="email" type="email" required maxLength={200} autoComplete="email" placeholder="you@example.com" className="field" aria-describedby={`${id}-note`} />
        <button className="btn btn-main shrink-0" disabled={state === "busy"}>{state === "busy" ? "Sending…" : button}</button>
      </div>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute size-px opacity-0" />
      <p id={`${id}-note`} className="mt-2 text-sm text-muted">{error ? <span role="alert" className="text-warn">{error}</span> : interest === "cheat-sheet" ? "We'll also send course news. Ask us to stop at any time." : "One email when it opens, and nothing else."}</p>
    </form>
  );
}
