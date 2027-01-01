/* Asks whether someone is a student or working. */
"use client";

import { useState } from "react";
import { DETAILS, type Profession } from "@/lib/community";
import { send } from "@/lib/send";

const WHO = [["student", "I'm a student"], ["working_professional", "I'm working"]] as const;

/** Student or working, and then where. Two taps, and the second one saves. */
export function AboutForm({ onDone }: { onDone: () => void }) {
  const [who, setWho] = useState<Profession | "">(""), [busy, setBusy] = useState(""), [error, setError] = useState("");
  async function choose(detail: string) {
    setBusy(detail);
    const reply = await send("/api/auth/about", { profession: who, detail });
    if (reply.ok) return onDone();
    setError(reply.message);
    setBusy("");
  }
  return (
    <div className="grid gap-5">
      <div role="group" aria-label="Student or working" className="grid grid-cols-2 pl-px pt-px">{WHO.map(([id, name]) => <button key={id} type="button" aria-pressed={who === id} className="chip min-h-14" onClick={() => setWho(id)}>{name}</button>)}</div>
      {who && (
        <div key={who} role="group" aria-label={who === "student" ? "Where you study" : "What you work in"} className="fade grid gap-2.5">
          <p className="label">{who === "student" ? "Where do you study?" : "What do you work in?"}</p>
          {Object.entries(DETAILS[who]).map(([id, name]) => <button key={id} type="button" disabled={Boolean(busy)} className="btn justify-start text-left" onClick={() => choose(id)}>{busy === id ? "Saving…" : name}</button>)}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-warn">{error}</p>}
      <p className="text-sm text-low">It helps us make the right lessons for you. We don&apos;t share it.</p>
    </div>
  );
}
