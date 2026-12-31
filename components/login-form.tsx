"use client";

import { useState, type FormEvent } from "react";
import { send } from "@/lib/send";

export function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const code = new FormData(event.currentTarget).get("code");
    const reply = sent ? await send("/api/auth/login", { email, code }) : await send("/api/auth/code", { email });
    if (reply.ok && sent) return location.assign(next);
    if (reply.ok) setSent(true);
    else setError(reply.message);
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      {sent ? (
        <>
          <p role="status">If <strong className="break-all">{email}</strong> has a course, a 6-digit code is on its way. It works for 10 minutes. Check spam if you don&apos;t see it.</p>
          <label><span className="label">Code</span><input key="code" name="code" required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} title="6 digits" className="field font-mono text-xl tracking-[0.3em]" /></label>
        </>
      ) : (
        <label><span className="label">The email you used to buy</span><input key="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field" placeholder="you@example.com" /></label>
      )}
      {error && <p role="alert" className="text-sm text-warn">{error}</p>}
      <button className="btn btn-main" disabled={busy}>{busy ? "One moment…" : sent ? "Sign in" : "Email me a code"}</button>
      {sent && <button type="button" className="link justify-self-start text-sm" onClick={() => { setSent(false); setError(""); }}>Use another email or send a new code</button>}
    </form>
  );
}
