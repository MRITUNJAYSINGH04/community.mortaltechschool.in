"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { LABS } from "@/lib/labs";

type Line = { command: string; output: string; meaning?: string };

export function Lab() {
  const [labId, setLabId] = useState(LABS[0]!.id);
  const [step, setStep] = useState(0);
  const [lines, setLines] = useState<Line[]>([]);
  const log = useRef<HTMLDivElement>(null);
  const lab = LABS.find((l) => l.id === labId)!;
  const next = lab.steps[step];

  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [lines]);

  function choose(id: string) {
    setLabId(id);
    setStep(0);
    setLines([]);
  }
  function runNext() {
    if (!next) return choose(LABS[(LABS.indexOf(lab) + 1) % LABS.length]!.id);
    setLines((all) => [...all, next]);
    setStep(step + 1);
  }
  function type(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem("command") as HTMLInputElement;
    const command = input.value.trim();
    input.value = "";
    if (!command) return;
    if (command === "clear") return setLines([]);
    if (next && (command === "next" || command.split(" ")[0] === next.command.split(" ")[0])) return runNext();
    setLines((all) => [...all, { command, output: command === "help" ? "next    run the suggested command\nclear   empty the screen" : `This demo only knows its own steps. ${next ? `Try: ${next.command.split(" ")[0]}` : "Type help."}` }]);
  }

  return (
    <div className="panel flex min-w-0 flex-col overflow-hidden">
      <div role="group" aria-label="Choose an exercise" className="flex border-b border-line">
        {LABS.map((l) => (
          <button key={l.id} type="button" aria-pressed={l.id === labId} onClick={() => choose(l.id)}
            className="min-h-12 flex-1 border-b-2 border-transparent px-2 text-sm font-semibold text-muted hover:text-ink aria-pressed:border-signal aria-pressed:text-ink">{l.name}</button>
        ))}
      </div>
      <div ref={log} role="log" aria-label="Terminal output" tabIndex={0} className="h-80 overflow-y-auto p-4 font-mono text-[0.82rem] leading-relaxed">
        <p className="mb-4 text-muted"># {lab.goal}</p>
        {lines.map((line, i) => (
          <div key={i} className="mb-4">
            <p className="break-words"><span className="text-signal">$</span> {line.command}</p>
            <pre className="mt-1 whitespace-pre-wrap break-words text-muted">{line.output}</pre>
            {line.meaning && <p className="mt-2 border-l-2 border-edge pl-3 font-sans text-sm">{line.meaning}</p>}
          </div>
        ))}
        <form onSubmit={type} className="flex items-center gap-2">
          <span className="text-signal" aria-hidden="true">$</span>
          <input name="command" aria-label="Type a command" autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder={next ? "type here" : "done"} className="min-h-8 w-full bg-transparent text-base caret-signal outline-none placeholder:text-[#75828f] sm:text-[0.82rem]" />
        </form>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-3">
        <button type="button" className="btn btn-small max-w-full" onClick={runNext}>
          {next ? <span className="truncate">Run <span className="font-mono font-normal">{next.command}</span></span> : "Try the next exercise"}
        </button>
        <span className="text-xs text-muted">Simulated. Nothing is scanned.</span>
      </div>
    </div>
  );
}
