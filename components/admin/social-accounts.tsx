"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import type { Account, Platform } from "@/lib/social";
import { Note } from "./note";
import { Face, PlatformIcon } from "./platform";
import { useAct } from "./use-act";

type Row = Omit<Account, "expires_at"> & { expires_at: string | null; today: number; gained: number | null };
const NAMES: Record<Platform, string> = { instagram: "Instagram", facebook: "Facebook Page", youtube: "YouTube", linkedin: "LinkedIn" };

export function SocialAccounts({ accounts, platforms, owner }: { accounts: Row[]; platforms: { id: Platform; name: string; ready: boolean }[]; owner: boolean }) {
  const { act, busy, note } = useAct();
  async function paste(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if ((await act("/api/admin/social/accounts", { token: new FormData(form).get("token") }, "POST", "Connected.")).ok) form.reset();
  }
  const total = accounts.reduce((n, a) => n + (a.followers ?? 0), 0);
  return (
    <>
      <section className="panel mb-8 p-5">
        <h2 className="text-lg">Connect an account</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{platforms.map((p) => (
          <li key={p.id}>{p.ready ? <a className="btn w-full" href={`/api/admin/connect/${p.id}`}><PlatformIcon platform={p.id} />{p.name}</a>
            : <div className="h-full border border-line p-3 text-sm"><span className="flex items-center gap-2 font-semibold"><PlatformIcon platform={p.id} />{p.name}</span><span className="mt-1 block text-muted">{owner ? <>Needs a free app once. <Link className="link text-ink" href="/admin/settings#connections">Set it up</Link></> : "The owner has to set it up first."}</span></div>}</li>
        ))}</ul>
        <p className="mt-4 text-sm text-low">To add another account of the same kind, press its button again and sign in with the other one.</p>
        <details className="mt-4 border-t border-line pt-4"><summary className="link w-fit text-sm text-muted">Add Instagram with a key from Meta&apos;s dashboard</summary>
          <form onSubmit={paste} className="mt-4 flex flex-wrap items-end gap-3"><label className="min-w-0 flex-1 basis-72"><span className="label">Key</span><input name="token" type="password" required autoComplete="off" className="field font-mono" /></label><button className="btn" disabled={busy}>Add</button></form>
          <p className="mt-2 text-sm text-muted">In your Meta app, open “API setup with Instagram login” and press “Generate token” next to the account. It is renewed here by itself once the Instagram app is set up.</p></details>
        <div className="mt-3 empty:hidden"><Note note={note} /></div>
      </section>
      {accounts.length === 0 ? <p className="text-muted">No accounts yet.</p> : (
        <>
          <p className="mb-4 text-muted">{accounts.length} {accounts.length === 1 ? "account" : "accounts"}, {total.toLocaleString("en-IN")} followers in all.</p>
          <ul className="grid gap-3 lg:grid-cols-2">{accounts.map((a) => (
            <li key={a.id} className="panel p-5">
              <div className="flex items-center gap-4"><Face {...a} /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{a.name}</span><span className="block truncate text-sm text-low">{NAMES[a.platform]}{a.handle && `, @${a.handle.replace(/^@/, "")}`}</span></span><span className={`text-sm font-semibold ${a.problem ? "text-warn" : "text-ok"}`}>{a.problem ? "Ended" : "Connected"}</span></div>
              {a.problem && <p className="mt-3 border-l-2 border-warn pl-3 text-sm">{a.problem}</p>}
              <dl className="mt-4 grid grid-cols-3 gap-4 text-sm"><div><dt className="text-low">Followers</dt><dd className="font-display text-lg font-semibold">{a.followers === null ? "Not given" : a.followers.toLocaleString("en-IN")}</dd></div><div><dt className="text-low">In 7 days</dt><dd className="font-display text-lg font-semibold">{a.gained === null ? "Not yet" : `${a.gained > 0 ? "+" : ""}${a.gained.toLocaleString("en-IN")}`}</dd></div><div><dt className="text-low">Posts in 24 h</dt><dd className="font-display text-lg font-semibold">{a.today} of {a.daily_limit}</dd></div></dl>
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4 text-sm">
                <label className="flex items-center gap-2 text-muted">Most posts a day<input type="number" min={1} max={50} defaultValue={a.daily_limit} className="field w-20 font-mono" onBlur={(e) => Number(e.target.value) !== a.daily_limit && act("/api/admin/social/accounts", { id: a.id, limit: Number(e.target.value) }, "PATCH", "Saved.")} /></label>
                <button type="button" className="btn btn-small ml-auto text-muted" disabled={busy} onClick={() => confirm(`Disconnect ${a.name}? Its scheduled posts and auto DMs are removed here. The account itself isn't touched.`) && act("/api/admin/social/accounts", { id: a.id }, "DELETE")}>Disconnect<span className="sr-only"> {a.name}</span></button>
              </div>
            </li>
          ))}</ul>
        </>
      )}
      <section className="mt-10 max-w-2xl"><h2 className="text-lg">How your accounts stay safe</h2><ul className="mt-3 grid list-disc gap-2 pl-5 text-muted marker:text-low"><li>Only the platforms&apos; official connections are used. Passwords are never asked for.</li><li>Posts to several accounts go out 20 seconds apart, and no account goes over its daily number.</li><li>Auto DMs only answer people who commented, one message each, well below Instagram&apos;s hourly limit.</li><li>There is no proxy. Hiding where posts come from looks like a fake account to Instagram and gets real ones blocked.</li></ul></section>
    </>
  );
}
