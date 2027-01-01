/* Signing in, joining, and resetting a password. */
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { send } from "@/lib/send";
import { AboutForm } from "./about-form";

/** `forgot` asks for the email, and `reset` takes the code and a new password. `about` is the one question after joining. */
type Way = "new" | "password" | "code" | "enter" | "forgot" | "reset" | "about";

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

export type Ways = { providers: (keyof typeof NAMES)[]; codes: boolean };
/** With `onDone` the form is inside a window, and what comes after signing in happens there, with no question in between: My learning asks it later. Google and GitHub always leave the page, and come back to `next`. */
export function LoginForm({ next, providers, codes, isNew, onDone }: Ways & { next: string; isNew: boolean; onDone?: () => void }) {
  const [way, setWay] = useState<Way>(isNew ? "new" : "password");
  const [who, setWho] = useState("");
  const [linkCode, setLinkCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const read = () => {
      const found = fromLink();
      if (!found) return;
      history.replaceState(null, "", location.pathname + location.search); // don't leave the code in the address bar
      setWho(found.email);
      setLinkCode(found.code);
      setWay(new URLSearchParams(location.search).has("reset") ? "reset" : "enter");
    };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);

  const finish = () => (onDone ? onDone() : location.assign(next));
  const go = (to: Way) => { setWay(to); setError(""); setLinkCode(""); };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget), password = form.get("password");
    if (way === "code" || way === "forgot") {
      const reply = await send("/api/auth/code", { email: who, reset: way === "forgot" });
      if (reply.ok) go(way === "code" ? "enter" : "reset"); else setError(reply.message);
    } else {
      const reply = way === "new" ? await send<{ ask: boolean }>("/api/auth/signup", { name: form.get("name"), who, password, website: form.get("website") })
        : way === "password" ? await send<{ ask: boolean }>("/api/auth/password", { who, password })
        : await send<{ ask: boolean }>("/api/auth/login", { email: who, code: form.get("code"), name: form.get("name"), password });
      if (!reply.ok) setError(reply.message); else if (reply.data.ask && !onDone) go("about"); else return finish();
    }
    setBusy(false);
  }

  const button = { new: "Create account", password: "Sign in", code: "Email me a code", enter: "Sign in", forgot: "Email me a reset code", reset: "Save and sign in", about: "" }[way];
  const byCode = way === "enter" || way === "reset", byEmail = way === "code" || way === "forgot";
  if (way === "about") return <div role="status"><p className="mb-5 font-display text-lg font-semibold">You&apos;re in. One quick question: what do you do?</p><AboutForm onDone={finish} /></div>;
  return (
    <div className="grid gap-5">
      {(way === "new" || way === "password") && (
        <div role="group" aria-label="Sign in or create an account" className="grid grid-cols-2 pl-px pt-px">{(["new", "password"] as const).map((id) => <button key={id} type="button" aria-pressed={way === id} className="chip" onClick={() => go(id)}>{id === "new" ? "Create account" : "Sign in"}</button>)}</div>
      )}
      {(way === "new" || way === "password" || way === "code") && providers.length > 0 && (
        <>
          <div className="grid gap-3">
            {providers.map((id) => (
              <a key={id} className="btn" href={`/api/auth/oauth/${id}?next=${encodeURIComponent(next)}`}><svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">{LOGOS[id]}</svg>Continue with {NAMES[id]}</a>
            ))}
          </div>
          <p className="flex items-center gap-4 text-sm text-low before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or</p>
        </>
      )}
      <form key={way} onSubmit={submit} className="relative grid gap-4">
        {way === "forgot" && <div><h2 className="text-lg">Reset your password</h2><p className="mt-1 text-sm text-muted">Enter the email of your account. We&apos;ll send a code to choose a new one.</p></div>}
        {byCode ? (
          <>
            <p role="status">{linkCode ? <>{way === "reset" ? "Choose a new password for" : "Signing in as"} <strong className="break-all">{who}</strong>.</> : <>We sent an 8-digit code to <strong className="break-all">{who}</strong>. It works for 10 minutes. Check spam if you don&apos;t see it.</>}</p>
            <label><span className="label">Code</span><input name="code" required autoFocus defaultValue={linkCode} inputMode="numeric" autoComplete="one-time-code" pattern="\d{8}" maxLength={8} title="8 digits" className="field font-mono text-xl tracking-[0.3em]" /></label>
            <label><span className="label">New password{way === "enter" && " (optional)"}</span><input name="password" type="password" required={way === "reset"} autoComplete="new-password" minLength={8} maxLength={200} className="field" /><span className="mt-1 block text-sm text-low">At least 8 characters. This replaces any password you had.</span></label>
          </>
        ) : (
          <>
            {way === "new" && <label><span className="label">Your name</span><input name="name" required minLength={2} maxLength={80} autoComplete="name" className="field" /></label>}
            <label><span className="label">{byEmail ? "Email" : "Email or phone number"}</span><input type={byEmail ? "email" : "text"} required autoComplete={byEmail ? "email" : "username"} autoCapitalize="none" spellCheck={false} maxLength={200} value={who} onChange={(e) => setWho(e.target.value)} className="field" placeholder={byEmail ? "you@example.com" : "you@example.com or 98765 43210"} /></label>
            {!byEmail && <label><span className="label">Password</span><input name="password" type="password" required minLength={way === "new" ? 8 : undefined} autoComplete={way === "new" ? "new-password" : "current-password"} maxLength={200} className="field" />{way === "new" && <span className="mt-1 block text-sm text-low">At least 8 characters.</span>}</label>}
            {way === "new" && <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute size-px opacity-0" />}
          </>
        )}
        {error && <p role="alert" className="text-sm text-warn">{error}</p>}
        <button className="btn btn-main" disabled={busy}>{busy ? "One moment…" : button}</button>
        {way === "password" && <div className="flex flex-wrap justify-between gap-x-5 gap-y-2 text-sm">{codes ? <><button type="button" className="link tap" onClick={() => go("forgot")}>Forgot your password?</button><button type="button" className="link tap text-low" onClick={() => go("code")}>Sign in with a code</button></> : <p className="text-low">Forgot your password? Write to <a className="link" href="mailto:mortaltechschool@gmail.com">mortaltechschool@gmail.com</a> and we&apos;ll reset it.</p>}</div>}
        {byEmail && <button type="button" className="link justify-self-start text-sm" onClick={() => go("password")}>{way === "forgot" ? "Back to sign in" : "Use your password instead"}</button>}
        {byCode && <button type="button" className="link justify-self-start text-sm" onClick={() => go(way === "reset" ? "forgot" : "code")}>Use another email or send a new code</button>}
      </form>
    </div>
  );
}
