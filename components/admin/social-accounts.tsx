/* Admin: connected accounts and their followers. */
"use client";

import type { FormEvent } from "react";
import type { Account, Platform } from "@/lib/social";
import { ConnectButton, type Door } from "./connect-button";
import { Note } from "./note";
import { Face, PlatformIcon } from "./platform";
import { useAct } from "./use-act";

type Row = Omit<Account, "expires_at"> & { expires_at: string | null; today: number; gained: number | null };
const NAMES: Record<Platform, string> = { instagram: "Instagram", facebook: "Facebook Page", youtube: "YouTube", linkedin: "LinkedIn" };
const ABOUT: Record<Platform, string> = { instagram: "Posts, reels and auto DMs. Needs a Business or Creator account.", facebook: "Posts to the Pages you manage.", youtube: "Uploads and schedules videos, and answers comments.", linkedin: "Posts to your own profile." };

export function SocialAccounts({ accounts, doors }: { accounts: Row[]; doors: Door[] }) {
  const { act, busy, note } = useAct();
  async function paste(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if ((await act("/api/admin/social/accounts", { token: new FormData(form).get("token") }, "POST", "Connected.")).ok) form.reset();
  }
  const total = accounts.reduce((n, a) => n + (a.followers ?? 0), 0);
  return (
    <>
      <ul className="mb-8 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2">{doors.map((door) => {
        const mine = accounts.filter((a) => a.platform === door.id);
        return (
          <li key={door.id} className="flex flex-col bg-surface p-5">
            <h2 className="flex items-center gap-2.5 text-lg"><PlatformIcon platform={door.id} />{door.name}</h2>
            <p className="mb-5 mt-1.5 text-sm text-muted">{mine.length ? `${mine.length} connected: ${mine.map((a) => (a.handle ? `@${a.handle.replace(/^@/, "")}` : a.name)).join(", ")}` : ABOUT[door.id]}</p>
            <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2"><ConnectButton door={door} another={mine.length > 0} main={door.id === "instagram" || door.id === "youtube"} /></div>
          </li>
        );
      })}</ul>
      <div className="mb-5 empty:hidden"><Note note={note} /></div>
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
      <details className="mt-8 border-t border-line pt-4"><summary className="link w-fit text-sm text-muted">Add Instagram with a key from Meta&apos;s dashboard</summary>
        <form onSubmit={paste} className="mt-4 flex max-w-2xl flex-wrap items-end gap-3"><label className="min-w-0 flex-1 basis-72"><span className="label">Key</span><input name="token" type="password" required autoComplete="off" className="field font-mono" /></label><button className="btn" disabled={busy}>Add</button></form>
        <p className="mt-2 max-w-2xl text-sm text-muted">In your Meta app, open “API setup with Unified login” and press “Generate token” next to the account.</p></details>
      <section className="mt-10 max-w-2xl"><h2 className="text-lg">How your accounts stay safe</h2><ul className="mt-3 grid list-disc gap-2 pl-5 text-muted marker:text-low"><li>Only the platforms&apos; official connections are used. Passwords are never asked for.</li><li>Posts to several accounts go out 20 seconds apart, and no account goes over its daily number.</li><li>Auto DMs only answer people who commented or wrote first, well below Instagram&apos;s hourly limit.</li><li>There is no proxy. Hiding where posts come from looks like a fake account to Instagram and gets real ones blocked.</li></ul></section>
    </>
  );
}
