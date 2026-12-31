"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ADMIN_HOME, HOME } from "@/lib/next-page";
import { send } from "@/lib/send";

type Way = "code" | "password" | "enter";

const LOGOS = {
  google: <><path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.2a5.3 5.3 0 0 1-2.3 3.4v2.9h3.7C21.7 18.8 23 15.8 23 12.3z" /><path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.5-2-6.4-4.7H1.8v3A11.5 11.5 0 0 0 12 23.5z" /><path fill="#FBBC05" d="M5.6 14.2a6.9 6.9 0 0 1 0-4.4v-3H1.8a11.5 11.5 0 0 0 0 10.4z" /><path fill="#EA4335" d="M12 5.1c1.7 0 3.2.6 4.4 1.7l3.3-3.3A11.5 11.5 0 0 0 1.8 6.8l3.8 3C6.5 7.1 9 5.1 12 5.1z" /></>,
  github: <path fill="currentColor" d="M12 1.5a10.5 10.5 0 0 0-3.3 20.5c.5.1.7-.2.7-.5v-1.9c-2.9.6-3.5-1.3-3.5-1.3-.5-1.2-1.2-1.5-1.2-1.5-1-.6.1-.6.1-.6 1 .1 1.6 1.1 1.6 1.1.9 1.6 2.5 1.1 3.1.9.1-.7.4-1.1.7-1.4-2.3-.3-4.8-1.2-4.8-5.2 0-1.2.4-2.1 1.1-2.8-.1-.3-.5-1.3.1-2.8 0 0 .9-.3 2.9 1.1a10 10 0 0 1 5.3 0c2-1.4 2.9-1.1 2.9-1.1.6 1.5.2 2.5.1 2.8.7.7 1.1 1.7 1.1 2.8 0 4-2.5 4.9-4.8 5.2.4.3.7 1 .7 2v2.9c0 .3.2.6.7.5A10.5 10.5 0 0 0 12 1.5z" />,
};
const NAMES = { google: "Google", github: "GitHub" };

/** Reads the code and email that our email put after the # in the link. */
function fromLink(): { code: string; email: string } | null {
  try {
    const text = atob(location.hash.slice(1).replaceAll("-", "+").replaceAll("_", "/"));
    return /^\d{8}\S+@\S+$/.test(text) ? { code: text.slice(0, 8), email: text.slice(8) } : null;
  } catch {
    return null;
  }
}

export function LoginForm({ next, providers, email: canEmail }: { next: string; providers: (keyof typeof NAMES)[]; email: boolean }) {
  const [way, setWay] = useState<Way>("code");
  const [email, setEmail] = useState("");
  const [linkCode, setLinkCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const read = () => {
      const found = fromLink();
      if (!found) return;
      history.replaceState(null, "", location.pathname + location.search); // don't leave the code in the address bar
      setEmail(found.email);
      setLinkCode(found.code);
      setWay("enter");
    };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);

  const go = (to: Way) => { setWay(to); setError(""); setLinkCode(""); };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    if (way === "code") {
      const reply = await send("/api/auth/code", { email });
      if (reply.ok) go("enter"); else setError(reply.message);
    } else {
      const reply = way === "password"
        ? await send<{ admin: boolean }>("/api/auth/password", { email, password: form.get("password") })
        : await send<{ admin: boolean }>("/api/auth/login", { email, code: form.get("code"), name: form.get("name"), password: form.get("password") });
      if (reply.ok) return location.assign(reply.data.admin && next === HOME ? ADMIN_HOME : next);
      setError(reply.message);
    }
    setBusy(false);
  }

  // Without a mail service no code can arrive, so don't offer one.
  if (!canEmail && !providers.length) return <p role="status" className="border-l-2 border-warn pl-3">Sign-in opens very soon. Nothing is wrong with your account.</p>;
  return (
    <div className="grid gap-5">
      {way !== "enter" && providers.length > 0 && (
        <>
          <div className="grid gap-3">
            {providers.map((id) => (
              <a key={id} className="btn" href={`/api/auth/oauth/${id}?next=${encodeURIComponent(next)}`}><svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">{LOGOS[id]}</svg>Continue with {NAMES[id]}</a>
            ))}
          </div>
          {canEmail && <p className="flex items-center gap-4 text-sm text-low before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or use your email</p>}
        </>
      )}
      {canEmail && <form key={way} onSubmit={submit} className="grid gap-4">
        {way === "enter" ? (
          <>
            <p role="status">{linkCode ? <>Signing in as <strong className="break-all">{email}</strong>.</> : <>We sent an 8-digit code to <strong className="break-all">{email}</strong>. It works for 10 minutes. Check spam if you don&apos;t see it.</>}</p>
            <label><span className="label">Code</span><input name="code" required autoFocus defaultValue={linkCode} inputMode="numeric" autoComplete="one-time-code" pattern="\d{8}" maxLength={8} title="8 digits" className="field font-mono text-xl tracking-[0.3em]" /></label>
            <details className="text-sm">
              <summary className="flex min-h-10 items-center text-muted hover:text-ink">New here, or want a password? Add your details</summary>
              <div className="grid gap-4 pt-2">
                <label><span className="label">Your name (optional)</span><input name="name" autoComplete="name" maxLength={80} className="field" /></label>
                <label><span className="label">New password (optional)</span><input name="password" type="password" autoComplete="new-password" minLength={10} maxLength={200} className="field" /><span className="mt-1 block text-low">At least 10 characters. This replaces any password you had.</span></label>
              </div>
            </details>
          </>
        ) : (
          <>
            <label><span className="label">Email</span><input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field" placeholder="you@example.com" /></label>
            {way === "password" && <label><span className="label">Password</span><input name="password" type="password" required autoComplete="current-password" maxLength={200} className="field" /></label>}
          </>
        )}
        {error && <p role="alert" className="text-sm text-warn">{error}</p>}
        <button className="btn btn-main" disabled={busy}>{busy ? "One moment…" : way === "code" ? "Email me a code" : "Sign in"}</button>
        {way === "code" && <button type="button" className="link justify-self-start text-sm" onClick={() => go("password")}>Use a password instead</button>}
        {way === "password" && <button type="button" className="link justify-self-start text-sm" onClick={() => go("code")}>Forgot it, or never set one? Get a code</button>}
        {way === "enter" && <button type="button" className="link justify-self-start text-sm" onClick={() => go("code")}>Use another email or send a new code</button>}
      </form>}
    </div>
  );
}
