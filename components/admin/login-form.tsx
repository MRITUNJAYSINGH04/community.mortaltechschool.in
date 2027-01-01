/* The admin sign-in form, and the one that makes the first password. */
"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { send } from "@/lib/send";

export function AdminLogin() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    const reply = await send("/api/admin/login", { email: form.get("email"), password: form.get("password") });
    if (reply.ok) return router.replace("/admin");
    setError(reply.message);
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <label><span className="label">Email</span><input className="field" name="email" type="email" required autoComplete="username" /></label>
      <label><span className="label">Password</span><input className="field" name="password" type="password" required autoComplete="current-password" /></label>
      {error && <p role="alert" className="text-sm text-warn">{error}</p>}
      <button className="btn btn-main" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}

const toText = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");

/** Shown only until the site is set up. Everything happens in the browser: the password is never sent anywhere. */
export function AdminSetup({ needsSecret }: { needsSecret: boolean }) {
  const [lines, setLines] = useState("");

  async function make(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(form.get("password"))), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 600_000 }, key, 256);
    setLines([
      `ADMIN_EMAIL=${form.get("email")}`,
      `ADMIN_PASSWORD_HASH=pbkdf2:600000:${toText(salt)}:${toText(new Uint8Array(bits))}`,
      ...(needsSecret ? [`JWT_SECRET=${toText(crypto.getRandomValues(new Uint8Array(32)))}`] : []), // a new one would sign everyone out
    ].join("\n"));
  }

  return (
    <>
      <p className="mb-5 text-muted">Choose your sign-in details, then add the values this makes to Vercel and redeploy. Your password stays in this browser; only a scrambled version goes to Vercel.</p>
      <form onSubmit={make} className="grid gap-4">
        <label><span className="label">Admin email</span><input className="field" name="email" type="email" required autoComplete="username" /></label>
        <label><span className="label">Password (at least 12 characters)</span><input className="field" name="password" type="password" required minLength={12} autoComplete="new-password" /></label>
        <button className="btn btn-main">Create the values</button>
      </form>
      {lines && (
        <label className="mt-6 block">
          <span className="label">Add these in Vercel, under Settings, then Environment Variables</span>
          <textarea readOnly rows={7} value={lines} onFocus={(e) => e.target.select()} className="field font-mono text-xs" />
        </label>
      )}
    </>
  );
}
