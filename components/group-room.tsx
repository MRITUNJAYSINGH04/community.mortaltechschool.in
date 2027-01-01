/* A community's channels and chat, for members. */
"use client";

import { useState } from "react";
import { send } from "@/lib/send";
import { Chat } from "./chat";

export function GroupRoom({ channels }: { channels: { id: string; name: string; topic: string; locked: boolean }[] }) {
  const [at, setAt] = useState(channels[0]?.id ?? ""), here = channels.find((c) => c.id === at) ?? channels[0];
  if (!here) return <p className="mt-8 text-muted">No channels yet.</p>;
  return (
    <div className="panel mt-8 grid h-[min(44rem,calc(100dvh-10rem))] min-h-[28rem] grid-rows-[auto_minmax(0,1fr)] md:grid-cols-[14rem_minmax(0,1fr)] md:grid-rows-1">
      <nav aria-label="Channels" className="thin-scroll flex gap-1 border-line p-3 max-md:overflow-x-auto max-md:border-b md:flex-col md:overflow-y-auto md:border-r">{channels.map((c) => <button key={c.id} type="button" aria-current={c.id === here.id ? "true" : undefined} onClick={() => setAt(c.id)} className="whitespace-nowrap rounded px-3 py-2 text-left text-muted hover:text-ink aria-[current]:bg-raised aria-[current]:text-ink"># {c.name}</button>)}</nav>
      <section aria-label={here.name} className="flex min-h-0 min-w-0 flex-col"><header className="border-b border-line px-5 py-3"><h2 className="text-base"># {here.name}</h2>{here.topic && <p className="text-sm text-low">{here.topic}</p>}</header>
        <Chat key={here.id} channel={`# ${here.name}`} url={`/api/groups/${here.id}`} canWrite={!here.locked} locked="Only the team writes here." post={async (body) => { const reply = await send(`/api/groups/${here.id}`, { body }); return reply.ok ? "" : reply.message; }} /></section>
    </div>
  );
}
