/* Admin: the connections listed under Settings. */
"use client";

import type { FormEvent } from "react";
import { Tick } from "../ui";
import { Note } from "./note";
import { Setup, type AppRow } from "./setup";
import { useAct } from "./use-act";

export function Connections({ apps, telegram, clock, local }: { apps: AppRow[]; telegram: string | null; clock: boolean; local: boolean }) {
  return (
    <section id="connections" className="mb-12 scroll-mt-24">
      <h2 className="mb-2 text-[1.4rem]">Connections</h2>
      <p className="mb-5 max-w-2xl text-muted">Each service needs its own free developer app once. After that, connecting any number of accounts takes one click each. Secrets are locked before they are saved and never shown again.</p>
      <ul className="panel divide-y divide-line">
        <Clock on={clock} local={local} />
        {apps.map((app) => <App key={app.id} app={app} />)}
        <Telegram name={telegram} />
      </ul>
    </section>
  );
}

const Head = ({ on, name, note }: { on: boolean; name: string; note: string }) => <summary className="flex min-h-14 items-center gap-4 px-5 py-3.5 hover:bg-raised"><Tick on={on} /><span className="min-w-0 flex-1 font-semibold">{name}</span><span className={`text-sm ${on ? "text-low" : "text-muted"}`}>{note}</span></summary>;

function Clock({ on, local }: { on: boolean; local: boolean }) {
  const { act, busy, note } = useAct();
  return (
    <li><details><Head on={on} name="Minute clock" note={on ? "Running" : local ? "Only on the live site" : "Not started"} />
      <div className="border-t border-line bg-canvas px-5 py-4"><p className="mb-4 max-w-2xl text-muted">Wakes the site every minute, so scheduled posts go out on time and auto DMs are answered within about two minutes, even when nobody is here. Without it, they only go out while this panel is open.</p>
        <div className="flex flex-wrap items-center gap-4"><button type="button" className="btn btn-small btn-main" disabled={busy} onClick={() => act("/api/admin/apps", { clock: true }, "POST", "Running.")}>{on ? "Start it again" : "Start it"}</button><Note note={note} /></div></div>
    </details></li>
  );
}

function App({ app }: { app: AppRow }) {
  const { act, busy, note } = useAct();
  return (
    <li><details><Head on={app.set} name={app.name} note={app.set ? "Ready" : "Not set up"} />
      <div className="border-t border-line bg-canvas px-5 py-5"><Setup app={app} />
        {app.set && <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-line pt-4"><button type="button" className="link text-sm text-muted" disabled={busy} onClick={() => confirm(`Remove the ${app.name} keys? Connected accounts may stop working.`) && act("/api/admin/apps", { app: app.id }, "DELETE")}>Remove the keys</button><Note note={note} /></div>}
      </div>
    </details></li>
  );
}

function Telegram({ name }: { name: string | null }) {
  const { act, busy, note } = useAct();
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if ((await act("/api/admin/apps", { telegram: new FormData(form).get("token") }, "POST", "Connected. Add the bot to your groups now.")).ok) form.reset();
  }
  return (
    <li><details><Head on={Boolean(name)} name="Telegram" note={name ? `@${name}` : "Not set up"} />
      <div className="grid gap-5 border-t border-line bg-canvas px-5 py-4">
        <ol className="grid max-w-3xl list-decimal gap-1.5 pl-5 text-muted marker:text-low"><li>In Telegram, open BotFather, send /newbot and follow it. It gives you a key.</li><li>Paste the key here.</li><li>Add the bot to each of your groups and make it an admin. The group then shows up when you edit a community.</li></ol>
        <form onSubmit={save} className="flex flex-wrap items-end gap-4"><label className="min-w-0 flex-1 basis-72"><span className="label">Bot key</span><input name="token" type="password" required autoComplete="off" className="field font-mono" /></label><button className="btn btn-main" disabled={busy}>{name ? "Replace" : "Connect"}</button></form>
        <div className="flex flex-wrap items-center gap-4"><Note note={note} />{name && <button type="button" className="link text-sm text-muted" disabled={busy} onClick={() => confirm("Disconnect the Telegram bot?") && act("/api/admin/apps", { app: "telegram" }, "DELETE")}>Disconnect</button>}</div>
      </div>
    </details></li>
  );
}
