"use client";

import { useRef, useState } from "react";
import type { Platform } from "@/lib/social";
import { Dialog } from "../dialog";
import { PlatformIcon } from "./platform";
import { Setup, type AppRow } from "./setup";

/** `setup` is only given to the owner, who may save an app's keys. */
export type Door = { id: Platform; name: string; ready: boolean; setup: AppRow | null };

/** Goes straight to the platform's own login. The very first time, the one-time set-up opens right here instead, and ends at that same login. */
export function ConnectButton({ door, another, from = "", main = true }: { door: Door; another?: boolean; from?: string; main?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [going, setGoing] = useState(false), [start, setStart] = useState(0), [round, setRound] = useState(0);
  const show = (step: number) => { setStart(step); setRound(round + 1); dialog.current?.showModal(); };
  const look = `btn ${main ? "btn-main" : ""}`, words = another ? `Add another ${door.name}` : `Connect ${door.name}`;
  return (
    <>
      {door.ready ? <a className={look} href={`/api/admin/connect/${door.id}${from && `?from=${from}`}`} onClick={() => setGoing(true)}><PlatformIcon platform={door.id} />{going ? `Opening ${door.name}…` : words}</a>
        : <button type="button" className={look} disabled={!door.setup} onClick={() => show(0)}><PlatformIcon platform={door.id} />{words}</button>}
      {!door.ready && !door.setup && <p className="w-full text-sm text-low">The owner has to set this up once.</p>}
      {door.ready && door.id === "instagram" && door.setup && <button type="button" className="link text-sm text-muted" onClick={() => show(1)}>Login refused?</button>}
      {door.setup && <Dialog ref={dialog} wide stay title={door.ready ? "Add the account to your Meta app first" : `Connect ${door.name}`}>
        {!door.ready && <p className="mb-5 max-w-2xl border-l-2 border-signal pl-3 text-muted">You do this once, for free. After that, this button opens {door.name}&apos;s login straight away, for as many accounts as you like.</p>}
        <Setup key={round} app={door.setup} from={from} start={start} />
      </Dialog>}
    </>
  );
}
