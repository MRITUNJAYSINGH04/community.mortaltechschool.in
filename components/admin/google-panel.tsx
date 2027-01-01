/* Admin: connects Google for sign-in, for the Sheet, and for sending mail. */
"use client";

import Link from "next/link";
import { Switch } from "./choices";
import { Note } from "./note";
import { useAct } from "./use-act";

type Props = { app: boolean; login: boolean; account: boolean; mail: string; title: string; url: string; script: boolean; waiting: number; lastSent: string | null; problem: string; came: string };
const CAME: Record<string, string> = { connected: "Connected. The Sheet is filling up now.", mail: "Gmail is connected. Password resets and receipts go out by themselves.", declined: "You didn't press Allow, so nothing was connected.", keys: "Add the Google app under Connections first.", failed: "Something went wrong. Try again." };

/** Google sign-in for students, the Gmail that sends for the site, and the Google Sheet that new users and orders are copied to. */
export function GooglePanel({ app, login, account, mail, title, url, script, waiting, lastSent, problem, came }: Props) {
  const { act, busy, note } = useAct();
  const send = async (everything: boolean) => act<{ sent: number }>("/api/admin/sheet", { everything }, "POST", "Done. The Sheet is up to date.");
  const make = async () => { if ((await act("/api/admin/google", {}, "POST", "Made. Copying everything in now.")).ok) await send(false); };
  const ready = Boolean(title) || script;
  return (
    <section className="mb-10 grid gap-4">
      <Switch title="Sign up with Google" text={app ? "Shows “Continue with Google” on the sign-in page, next to email and password." : <>Needs your Google app. Add it under <Link className="link" href="#connections">YouTube in Connections</Link>.</>} on={login && app} onChange={(on) => void act("/api/admin/google", { login: on }, "PATCH")} />
      {came && <p role="status" className="border-l-2 border-signal pl-3 text-sm">{CAME[came] ?? came}</p>}
      <div className="panel p-5">
        <h2 className="text-lg">Email from your Gmail</h2>
        <p className="mt-2 text-muted">{mail ? <>Password resets, sign-in codes and receipts go out from <strong className="text-ink">{mail}</strong> by themselves.</> : "People who forget their password get a reset code by email, with nothing for you to do. This site can only send. It can't read your mail."}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">{mail ? <><button type="button" className="btn btn-small" disabled={busy} onClick={() => void act("/api/admin/google", { test: true }, "POST", `Sent to ${mail}.`)}>Send me a test</button><button type="button" className="btn btn-small" disabled={busy} onClick={() => confirm("Disconnect Gmail? People can't reset a password by email until you connect one again.") && void act("/api/admin/google?for=mail", {}, "DELETE")}>Disconnect</button></> : <a className={`btn btn-main ${app ? "" : "pointer-events-none opacity-50"}`} href="/api/admin/google?for=mail">Connect Gmail</a>}</div>
      </div>
      <div className="panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg">Google Sheet</h2>{url && <a className="btn btn-small" href={url} target="_blank" rel="noreferrer">Open the Sheet</a>}</div>
        <p className="mt-2 text-muted">{ready ? <>{title && <>Copying to <strong className="text-ink">{title}</strong>. </>}{waiting ? `${waiting} changes are waiting to be sent.` : "Up to date."}{lastSent && ` Last sent ${lastSent}.`}</> : "Connect once. The site makes a private Sheet in your Google Drive, and adds every new user and order by itself."}</p>
        {problem && ready && <p role="alert" className="mt-3 border-l-2 border-warn pl-3 text-sm">{problem}</p>}
        {!ready && !account && <div className="mt-4"><a className={`btn btn-main ${app ? "" : "pointer-events-none opacity-50"}`} href="/api/admin/google">Connect Google Sheets</a></div>}
        {!script && account && !title && <div className="mt-4"><button type="button" className="btn btn-main" disabled={busy} onClick={() => void make()}>Make the Sheet</button></div>}
        <div className="mt-4 flex flex-wrap items-center gap-3">{ready && <><button type="button" className="btn btn-small" disabled={busy} onClick={() => void send(false)}>Send what&apos;s waiting</button><button type="button" className="btn btn-small" disabled={busy} onClick={() => void send(true)}>Send everything again</button></>}
          {account && !script && <button type="button" className="btn btn-small" disabled={busy} onClick={() => confirm("Disconnect Google Sheets? New rows stop being added. The Sheet stays as it is.") && void act("/api/admin/google", {}, "DELETE")}>Disconnect</button>}<Note note={note} /></div>
        {!script && <form onSubmit={(e) => { e.preventDefault(); location.assign(`/api/admin/google?sheet=${encodeURIComponent(String(new FormData(e.currentTarget).get("sheet")))}`); }} className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4">
          <label className="min-w-0 flex-1 basis-72 text-sm text-muted">{title ? "Use another Sheet" : "Or use a Sheet you already have"}<input name="sheet" type="url" required placeholder="https://docs.google.com/spreadsheets/d/…" className="field mt-1.5" /></label>
          <button className="btn" disabled={!app}>Use this Sheet</button>
          <p className="basis-full text-sm text-low">Google shows the Sheet. Choose it and press Allow. We can only open that one file. Keep it on Restricted: it holds customers&apos; details.</p>
        </form>}
        <p className="mt-4 text-sm text-low">Daily_Summary has one row for each day. Site_Log has everything that happens, newest first: visits, payments, emails, codes, auto DMs and your own changes. It never holds the codes themselves. It is a copy. Editing a row there doesn&apos;t change the site. We only write in our own tabs, so other tabs in the Sheet are safe.</p>
      </div>
    </section>
  );
}
