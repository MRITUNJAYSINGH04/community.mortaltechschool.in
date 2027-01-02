"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ChatMessage } from "@/lib/groups";
import { send } from "@/lib/send";

/** One channel. New messages are fetched every few seconds while the page is in view. Give it a new key for each channel. */
export function Chat({ url, channel, canWrite, post, moderate, locked, most = 2000 }: { most?: number; url: string; channel: string; canWrite: boolean; post: (body: string) => Promise<string>; moderate?: (id: number, hidden: boolean) => Promise<{ ok: boolean; message?: string }>; locked?: string }) {
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null), last = useRef(0), fetching = useRef(false), atEnd = useRef(true), lost = useRef(false);

  const look = useRef(async () => {});
  useEffect(() => {
    look.current = async () => {
      if (fetching.current) return;
      fetching.current = true;
      const reply = await send<ChatMessage[]>(`${url}${url.includes("?") ? "&" : "?"}after=${last.current}`, undefined, "GET");
      fetching.current = false;
      if (!reply.ok) { setMessages((old) => old ?? []); lost.current = true; setNote(reply.message); return; }
      if (lost.current) { lost.current = false; setNote(""); }
      last.current = reply.data.at(-1)?.id ?? last.current;
      setMessages((old) => [...(old ?? []), ...reply.data.filter((m) => !old?.some((o) => o.id === m.id))].slice(-400));
    };
    void look.current();
    const timer = setInterval(() => document.visibilityState === "visible" && void look.current(), 5000);
    return () => clearInterval(timer);
  }, [url]);
  useEffect(() => { const el = box.current; if (el && atEnd.current) el.scrollTop = el.scrollHeight; }, [messages]);

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    const problem = await post(text);
    setBusy(false); setNote(problem);
    if (!problem) { setText(""); atEnd.current = true; await look.current(); }
  }
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div ref={box} role="log" aria-label={channel} tabIndex={0} className="thin-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4" onScroll={(e) => { const el = e.currentTarget; atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}>
        {!messages ? <p className="text-muted">Loading…</p> : messages.length === 0 ? <p className="text-muted">No messages yet.{canWrite && " Say hello."}</p> : (
          <ol className="grid gap-4">{messages.map((m, i) => {
            const same = i > 0 && messages[i - 1]!.name === m.name && Date.parse(m.at) - Date.parse(messages[i - 1]!.at) < 300_000;
            return (
              <li key={m.id} className={`group flex gap-3 ${same ? "-mt-3" : ""} ${m.hidden ? "opacity-40" : ""}`}>
                <span aria-hidden="true" className={`grid w-9 shrink-0 place-items-center self-start rounded-full text-sm font-semibold ${same ? "h-0 overflow-hidden" : "h-9"} ${m.team ? "bg-signal text-canvas" : "bg-raised"}`}>{m.name.slice(0, 1).toUpperCase()}</span>
                <div className="min-w-0 flex-1">{!same && <p className="flex flex-wrap items-baseline gap-x-2"><span className="font-semibold">{m.name}</span>{m.team && <span className="text-xs text-signal">Team</span>}{m.origin === "telegram" && <span className="text-xs text-low">from Telegram</span>}<time className="text-xs text-low" dateTime={m.at}>{new Date(m.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time></p>}
                  <p className="whitespace-pre-line break-words text-[0.95rem]"><Linked text={m.body} /></p></div>
                {moderate && <button type="button" className="link self-start text-xs text-low" onClick={async () => { const reply = await moderate(m.id, !m.hidden); setNote(reply.ok ? "" : (reply.message ?? "")); if (reply.ok) setMessages((old) => old!.map((o) => (o.id === m.id ? { ...o, hidden: !m.hidden } : o))); }}>{m.hidden ? "Show" : "Hide"}<span className="sr-only"> the message by {m.name}</span></button>}
              </li>
            );
          })}</ol>
        )}
      </div>
      <div className="border-t border-line p-4">
        {canWrite ? <form onSubmit={submit} className="flex items-end gap-3"><textarea aria-label={`Message ${channel}`} rows={1} maxLength={most} placeholder={`Message ${channel}`} className="field max-h-40 min-w-0 flex-1 resize-none [field-sizing:content]" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submit(); } }} /><button className="btn btn-main" disabled={busy || !text.trim()}>Send</button></form> : <p className="text-sm text-muted">{locked}</p>}
        {note && <p role="alert" className="mt-2 text-sm text-warn">{note}</p>}
      </div>
    </div>
  );
}

/** Only web addresses become links, and the text itself is never treated as HTML. */
const Linked = ({ text }: { text: string }) => text.split(/(https:\/\/[^\s<>"']+)/).map((part, i) => (i % 2 ? <a key={i} className="link break-all" href={part} target="_blank" rel="noreferrer nofollow ugc">{part}</a> : part));
