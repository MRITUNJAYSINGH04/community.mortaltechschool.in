/* A student's notes under a lesson. */
"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { send } from "@/lib/send";
import { clock } from "@/lib/time";
import type { PlayerHandle } from "./player";

const STAMP = /^\[((?:\d+:)?\d{1,2}:\d{2})\]\s*(.*)$/;
const seconds = (stamp: string) => stamp.split(":").reduce((total, part) => total * 60 + Number(part), 0);

/** Saves a moment after you stop typing, and straight away when you leave the lesson or the page. */
export function Notes({ lessonId, initial, player, onChange }: { lessonId: string; initial: string; player?: RefObject<PlayerHandle | null>; onChange: (body: string) => void }) {
  const [body, setBody] = useState(initial);
  const [status, setStatus] = useState<"idle" | "typing" | "saved">("idle");
  const [error, setError] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);
  const latest = useRef(initial);
  const saved = useRef(initial);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const saving = useRef(false);

  async function save() {
    clearTimeout(timer.current);
    if (saving.current) return; // the save in progress picks up newer text when it finishes
    saving.current = true;
    while (saved.current !== latest.current) {
      const sending = latest.current;
      const reply = await send("/api/notes", { lessonId, body: sending });
      setError(reply.ok ? "" : reply.message);
      if (!reply.ok) break;
      saved.current = sending;
      setStatus("saved");
    }
    saving.current = false;
  }

  function write(text: string) {
    setBody(text);
    latest.current = text;
    onChange(text);
    setStatus("typing");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), 900);
  }

  /** Starts a new line with the video's current time, ready to type after it. */
  function stamp() {
    const now = clock(Math.floor(player?.current?.time() ?? 0));
    const before = body.trimEnd();
    write(`${before}${before ? "\n" : ""}[${now}] `);
    requestAnimationFrame(() => { area.current?.focus(); area.current?.setSelectionRange(latest.current.length, latest.current.length); });
  }

  useEffect(() => {
    const leave = () => {
      if (saved.current === latest.current) return;
      navigator.sendBeacon("/api/notes", new Blob([JSON.stringify({ lessonId, body: latest.current })], { type: "application/json" }));
      saved.current = latest.current;
    };
    addEventListener("pagehide", leave);
    return () => { removeEventListener("pagehide", leave); clearTimeout(timer.current); leave(); };
  }, [lessonId]);

  const stamps = body.split("\n").flatMap((line) => { const found = line.match(STAMP); return found ? [{ at: found[1]!, text: found[2]! }] : []; });
  return (
    <div className="grid max-w-3xl gap-4">
      {player && <button type="button" className="btn btn-small justify-self-start" onClick={stamp}>Add a note at this moment</button>}
      <textarea ref={area} aria-label="Your notes for this lesson" rows={7} maxLength={10_000} value={body} placeholder="Write a note. It saves on its own and stays with this lesson."
        className="field min-h-40 px-4 py-3 leading-relaxed" onBlur={() => void save()} onChange={(e) => write(e.target.value)} />
      <p className="text-sm text-low">{error ? <span role="alert" className="text-warn">{error}</span> : <span role="status">{status === "typing" ? "Saving…" : status === "saved" ? "Saved. Only you can see this." : "Only you can see your notes."}</span>}</p>
      {player && stamps.length > 0 && (
        <ul aria-label="Jump to a moment" className="border border-line">
          {stamps.map((s, i) => (
            <li key={i} className="border-line [&+li]:border-t"><button type="button" onClick={() => player.current?.jump(seconds(s.at))} className="flex w-full gap-4 px-4 py-2.5 text-left text-[0.93rem] transition-colors hover:bg-raised"><span className="font-mono text-ok">{s.at}</span><span className="min-w-0 flex-1 truncate text-muted">{s.text || "No text"}</span></button></li>
          ))}
        </ul>
      )}
    </div>
  );
}
