"use client";

import { useRef, useState } from "react";
import { send } from "@/lib/send";
import { clock } from "@/lib/time";
import type { YtPick } from "@/lib/youtube";
import { Dialog } from "../dialog";

/** Picks videos from a connected channel and adds each one as a lesson, with its title, length and description. */
export function YouTubePicker({ channels, used, modules, onAdd }: { channels: { id: string; name: string }[]; used: string[]; modules: string[]; onAdd: (module: number, videos: YtPick[]) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [all, setAll] = useState<YtPick[] | null>(null), [note, setNote] = useState(""), [find, setFind] = useState("");
  const [picked, setPicked] = useState<string[]>([]), [target, setTarget] = useState(0), [hideUsed, setHideUsed] = useState(true);
  async function load(id: string) {
    setAll(null); setPicked([]); setNote("Reading the channel…");
    const reply = await send<YtPick[]>(`/api/admin/social/youtube?what=all&id=${id}`, undefined, "GET");
    setNote(reply.ok ? "" : reply.message);
    if (reply.ok) setAll(reply.data);
  }
  const words = find.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = (all ?? []).filter((v) => v.privacy !== "private" && v.embeds && (!hideUsed || !used.includes(v.id)) && words.every((w) => v.title.toLowerCase().includes(w)));
  const toggle = (id: string, on: boolean) => setPicked((p) => (on ? [...p, id] : p.filter((x) => x !== id)));
  return (
    <>
      <button type="button" className="btn btn-small" onClick={() => { dialog.current?.showModal(); if (!all && channels[0]) void load(channels[0].id); }}>Add from YouTube</button>
      <Dialog ref={dialog} title="Add videos from YouTube" wide>
        <div className="flex flex-wrap items-end gap-3">
          {channels.length > 1 && <label><span className="label">Channel</span><select className="field" onChange={(e) => load(e.target.value)}>{channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
          <label className="min-w-0 flex-1 basis-52"><span className="label">Search titles</span><input type="search" className="field" value={find} onChange={(e) => setFind(e.target.value)} /></label>
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-signal" checked={hideUsed} onChange={(e) => setHideUsed(e.target.checked)} />Hide the ones already in this course</label>
        </div>
        {note && <p role="status" className="mt-4 text-muted">{note}</p>}
        {all && <>
          <div className="mt-4 flex items-center justify-between text-sm text-muted"><span>{shown.length} videos</span><button type="button" className="link" onClick={() => setPicked(picked.length ? [] : shown.map((v) => v.id))}>{picked.length ? "Choose none" : "Choose all"}</button></div>
          <ul className="thin-scroll mt-2 max-h-[45dvh] divide-y divide-line overflow-y-auto border border-line">{shown.map((v) => <li key={v.id}><label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 hover:bg-raised"><input type="checkbox" className="size-4 shrink-0 accent-signal" checked={picked.includes(v.id)} onChange={(e) => toggle(v.id, e.target.checked)} /><span className="min-w-0 flex-1">{v.title}</span><span className="font-mono text-sm text-low">{clock(v.seconds)}</span></label></li>)}</ul>
          <div className="mt-5 flex flex-wrap items-end gap-3">
            <label className="min-w-0 flex-1 basis-52"><span className="label">Add to</span><select className="field" value={target} onChange={(e) => setTarget(Number(e.target.value))}>{modules.map((m, i) => <option key={i} value={i}>{i + 1}. {m}</option>)}<option value={modules.length}>A new module</option></select></label>
            <button type="button" className="btn btn-main" disabled={!picked.length} onClick={() => { onAdd(target, all.filter((v) => picked.includes(v.id)).reverse()); setPicked([]); dialog.current?.close(); }}>Add {picked.length || ""} {picked.length === 1 ? "lesson" : "lessons"}</button>
          </div>
        </>}
      </Dialog>
    </>
  );
}
