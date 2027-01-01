"use client";

import Link from "next/link";
import { useState } from "react";
import { Switch } from "./choices";
import { Note } from "./note";
import { useAct } from "./use-act";

type Props = { app: boolean; login: boolean; account: boolean; title: string; url: string; script: boolean; waiting: number; lastSent: string | null; problem: string; came: string };
const CAME: Record<string, string> = { connected: "Google Sheets is connected. Now choose the Sheet.", declined: "You didn't press Allow, so nothing was connected.", keys: "Add the Google app under Connections first.", failed: "Something went wrong. Try again." };

/** Google sign-in for students, and the Google Sheet that new users and orders are copied to. */
export function GooglePanel({ app, login, account, title, url, script, waiting, lastSent, problem, came }: Props) {
  const { act, busy, note } = useAct(), [link, setLink] = useState("");
  const send = async (everything: boolean) => act<{ sent: number }>("/api/admin/sheet", { everything }, "POST", "Done. The Sheet is up to date.");
  const choose = async (to: string) => { if ((await act("/api/admin/google", { link: to }, "POST", "Chosen. Copying everything in now.")).ok) { setLink(""); await send(false); } };
  const ready = Boolean(title) || script;
  return (
    <section className="mb-10 grid gap-4">
      <Switch title="Sign up with Google" text={app ? "Shows “Continue with Google” on the sign-in page, next to email and password." : <>Needs your Google app. Add it under <Link className="link" href="#connections">YouTube in Connections</Link>.</>} on={login && app} onChange={(on) => void act("/api/admin/google", { login: on }, "PATCH")} />
      <div className="panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg">Google Sheet</h2>{url && <a className="btn btn-small" href={url} target="_blank" rel="noreferrer">Open the Sheet</a>}</div>
        {came && <p role="status" className="mt-3 border-l-2 border-signal pl-3 text-sm">{CAME[came] ?? came}</p>}
        <p className="mt-2 text-muted">{ready ? <>{title && <>Copying to <strong className="text-ink">{title}</strong>. </>}{waiting ? `${waiting} changes are waiting to be sent.` : "Up to date."}{lastSent && ` Last sent ${lastSent}.`}</> : "Every new user, order and course is added to your Sheet by itself."}</p>
        {problem && ready && <p role="alert" className="mt-3 border-l-2 border-warn pl-3 text-sm">{problem}</p>}
        {!ready && !account && <div className="mt-4"><a className={`btn btn-main ${app ? "" : "pointer-events-none opacity-50"}`} href="/api/admin/google">Connect Google Sheets</a></div>}
        {!script && account && (
          <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void choose(link); }}>
            <label className="min-w-0 flex-1 basis-72"><span className="label">{title ? "Use another Sheet" : "Paste your Sheet's link"}</span><input className="field font-mono text-sm" required placeholder="https://docs.google.com/spreadsheets/d/…" value={link} onChange={(e) => setLink(e.target.value)} /></label>
            <button className="btn btn-main" disabled={busy}>Use this Sheet</button>{!title && <button type="button" className="btn" disabled={busy} onClick={() => void choose("")}>Make a new one</button>}
          </form>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">{ready && <><button type="button" className="btn btn-small" disabled={busy} onClick={() => void send(false)}>Send what&apos;s waiting</button><button type="button" className="btn btn-small" disabled={busy} onClick={() => void send(true)}>Send everything again</button></>}
          {account && !script && <button type="button" className="btn btn-small" disabled={busy} onClick={() => confirm("Disconnect Google Sheets? New rows stop being added. The Sheet stays as it is.") && void act("/api/admin/google", {}, "DELETE")}>Disconnect</button>}<Note note={note} /></div>
        <p className="mt-4 text-sm text-low">It is a copy. Editing a row there doesn&apos;t change the site. We only write in our own tabs, so other tabs in the Sheet are safe.</p>
      </div>
    </section>
  );
}
