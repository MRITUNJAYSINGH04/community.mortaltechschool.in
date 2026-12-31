"use client";

import { useEffect, useRef, useState } from "react";
import { send } from "@/lib/send";

/** Saves a moment after you stop typing, and straight away when you leave the lesson or the page. */
export function Notes({ lessonId, initial, onChange }: { lessonId: string; initial: string; onChange: (body: string) => void }) {
  const [body, setBody] = useState(initial);
  const [status, setStatus] = useState<"idle" | "typing" | "saved">("idle");
  const [error, setError] = useState("");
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

  useEffect(() => {
    const leave = () => {
      if (saved.current === latest.current) return;
      navigator.sendBeacon("/api/notes", new Blob([JSON.stringify({ lessonId, body: latest.current })], { type: "application/json" }));
      saved.current = latest.current;
    };
    addEventListener("pagehide", leave);
    return () => { removeEventListener("pagehide", leave); clearTimeout(timer.current); leave(); };
  }, [lessonId]);

  return (
    <div className="max-w-3xl">
      <textarea aria-label="Your notes for this lesson" rows={7} maxLength={10_000} value={body} placeholder="Write a note. It saves on its own and stays with this lesson."
        className="field min-h-40 px-4 py-3 leading-relaxed" onBlur={() => void save()}
        onChange={(e) => {
          setBody(e.target.value);
          latest.current = e.target.value;
          onChange(e.target.value);
          setStatus("typing");
          clearTimeout(timer.current);
          timer.current = setTimeout(() => void save(), 900);
        }} />
      <p className="mt-2 text-sm text-low">{error ? <span role="alert" className="text-warn">{error}</span> : <span role="status">{status === "typing" ? "Saving…" : status === "saved" ? "Saved. Only you can see this." : "Only you can see your notes."}</span>}</p>
    </div>
  );
}
