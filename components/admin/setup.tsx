/* Admin: walks through making a developer app, one step at a time. */
"use client";

import { useState, type FormEvent } from "react";
import { Icon } from "../ui";
import { Copy } from "./copy";
import { Note } from "./note";
import { useAct } from "./use-act";

type Out = { label: string; url: string };
export type SetupStep = { title: string; text: string; open?: Out; also?: Out; copy?: { label: string; value: string }[] };
export type AppRow = { id: string; name: string; set: boolean; idName: string; secretName: string; paste: string; steps: SetupStep[] };

const Open = ({ to, main }: { to: Out; main?: boolean }) => <a className={`btn ${main ? "btn-main" : ""}`} href={to.url} target="_blank" rel="noreferrer">{to.label}<Icon name="link" className="size-4" /></a>;

export const StepBody = ({ step }: { step: SetupStep }) => (
  <>
    <p className="mt-2 max-w-2xl text-muted">{step.text}</p>
    {step.copy?.map((c) => <div key={c.label} className="mt-4"><span className="label">{c.label}</span><div className="flex flex-wrap items-center gap-3 border border-line bg-canvas px-3 py-2"><code className="min-w-0 flex-1 break-all font-mono text-sm">{c.value}</code><Copy text={c.value} /></div></div>)}
    {(step.open || step.also) && <div className="mt-5 flex flex-wrap gap-3">{step.open && <Open to={step.open} main />}{step.also && <Open to={step.also} />}</div>}
  </>
);

/** The set-up each platform needs once, one step at a time. Saving the two values goes straight on to that platform's login. */
export function Setup({ app, from = "", start = 0 }: { app: AppRow; from?: string; start?: number }) {
  const { act, busy, note } = useAct();
  const [at, setAt] = useState(start), [leaving, setLeaving] = useState(false);
  const all = app.steps.length + 1, step = app.steps[at];
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (!(await act("/api/admin/apps", { app: app.id, id: data.get("id"), secret: data.get("secret") })).ok) return;
    setLeaving(true);
    window.open(`/api/admin/connect/${app.id}${from && `?from=${from}`}`, "_self"); // not a page of ours, so the router can't open it
  }
  return (
    <div>
      <ol className="mb-5 flex gap-1.5" aria-label="Steps">{Array.from({ length: all }, (_, i) => <li key={i} className="flex-1"><button type="button" aria-label={`Step ${i + 1}: ${app.steps[i]?.title ?? "Paste the two values"}`} aria-current={i === at ? "step" : undefined} onClick={() => setAt(i)} className="block w-full py-2"><span className={`block h-1 rounded-full ${i <= at ? "bg-signal" : "bg-edge"}`} /></button></li>)}</ol>
      <p className="text-sm text-low">Step {at + 1} of {all}</p>
      <h3 className="mt-1 text-lg">{step?.title ?? "Paste the two values"}</h3>
      {step ? <StepBody step={step} /> : (
        <form onSubmit={save} className="mt-2">
          <p className="max-w-2xl text-muted">{app.paste} They are locked before they are saved and never shown again.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2"><label><span className="label">{app.idName}</span><input name="id" required autoComplete="off" spellCheck={false} className="field font-mono" /></label><label><span className="label">{app.secretName}</span><input name="secret" type="password" required autoComplete="off" className="field font-mono" /></label></div>
          <button className="btn btn-main mt-5" disabled={busy || leaving}>{leaving ? `Opening ${app.name}…` : `Save and log in with ${app.name}`}</button>
        </form>
      )}
      <div className="mt-3 empty:hidden"><Note note={note} /></div>
      <div className="mt-6 flex justify-between gap-3 border-t border-line pt-4">{at > 0 ? <button type="button" className="btn" onClick={() => setAt(at - 1)}>Back</button> : <span />}{step && <button type="button" className="btn" onClick={() => setAt(at + 1)}>Done, next</button>}</div>
    </div>
  );
}
