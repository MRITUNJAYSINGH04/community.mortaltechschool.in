"use client";

import { useEffect, useRef, useState } from "react";
import { RUNS, type Agent } from "@/lib/agent-runs";

const TEAM: Agent[] = ["Planner", "Researcher", "Builder", "Reviewer"];

/** A small team of agents working through a task. Scripted, and it says so: the lesson is in how the work moves and where a person steps in. */
export function AgentRun() {
  const [runId, setRunId] = useState(RUNS[0]!.id);
  const [shown, setShown] = useState(1);
  const [answer, setAnswer] = useState<"yes" | "no" | null>(null);
  const [playing, setPlaying] = useState(true);
  const log = useRef<HTMLOListElement>(null);
  const run = RUNS.find((r) => r.id === runId)!;
  const steps = [...run.steps, ...(answer ? run[answer] : [])];
  const asking = !answer && shown >= run.steps.length;
  const finished = Boolean(answer) && shown >= steps.length;
  const active = finished || asking ? null : steps[shown]?.who;

  useEffect(() => {
    if (!playing || asking || finished) return;
    const timer = setTimeout(() => setShown((n) => n + 1), 1500);
    return () => clearTimeout(timer);
  }, [playing, shown, asking, finished]);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" }); }, [shown, answer]);

  function start(id: string) { setRunId(id); setShown(1); setAnswer(null); setPlaying(true); }
  function choose(value: "yes" | "no") { setAnswer(value); setPlaying(true); }

  return (
    <section aria-label="Watch agents work" data-still className="overflow-hidden rounded-[4px] border border-edge bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-2.5">
        <label className="flex min-w-0 flex-1 items-center gap-3 text-sm"><span className="shrink-0 text-low">Task</span>
          <select value={runId} onChange={(e) => start(e.target.value)} className="h-9 min-w-0 flex-1 truncate bg-surface font-semibold">{RUNS.map((r) => <option key={r.id} value={r.id}>{r.task}</option>)}</select>
        </label>
      </div>
      <ul className="grid grid-cols-4 border-b border-line" aria-label="The agents">
        {TEAM.map((name) => (
          <li key={name} className={`flex items-center gap-2 border-line px-2.5 py-2 text-[0.72rem] transition-colors sm:px-4 sm:text-[0.82rem] [&+li]:border-l ${active === name ? "bg-raised text-ink" : "text-low"}`}>
            <span aria-hidden="true" className={`size-1.5 shrink-0 max-[26rem]:hidden ${active === name ? "animate-pulse bg-agents" : steps.slice(0, shown).some((s) => s.who === name) ? "bg-ok" : "bg-edge"}`} />{name}
          </li>
        ))}
      </ul>
      <ol ref={log} role="log" aria-label="What the agents did" tabIndex={0} className="thin-scroll h-[19.5rem] overflow-y-auto px-4 py-1 text-[0.9rem] leading-relaxed">
        {steps.slice(0, shown).map((step, i) => (
          <li key={`${runId}-${i}`} className="grid grid-cols-[5.6rem_minmax(0,1fr)] gap-3 border-line py-2.5 [&+li]:border-t" style={{ animation: "assemble .32s ease-out" }}>
            <span className={`pt-px font-mono text-[0.76rem] ${step.who === "Reviewer" ? "text-ai" : "text-low"}`}>{step.who}</span>
            <span>{step.says}
              {step.tool && <span className="mt-1.5 block break-words border-l-2 border-violet pl-3 font-mono text-[0.76rem] text-muted"><span className="text-agents">{step.tool}</span><br />{step.result}</span>}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex min-h-[4.25rem] flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
        {asking ? (
          <>
            <p role="status" className="min-w-0 flex-1 basis-48 text-sm font-semibold">{run.ask}</p>
            <span className="flex flex-wrap gap-2"><button type="button" className="btn btn-small btn-main" onClick={() => choose("yes")}>{run.approve}</button><button type="button" className="btn btn-small" onClick={() => choose("no")}>{run.refuse}</button></span>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-small" onClick={() => (finished ? start(RUNS[(RUNS.indexOf(run) + 1) % RUNS.length]!.id) : setPlaying(!playing))}>{finished ? "Next task" : playing ? "Pause" : "Resume"}</button>
            <span className="text-xs text-low">A scripted demo. No AI model is running.</span>
          </>
        )}
      </div>
    </section>
  );
}
