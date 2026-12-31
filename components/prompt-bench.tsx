"use client";

import { useState } from "react";
import { Tick } from "./ui";

const EMAIL = "Hi, the invoice for the March workshop is attached. Total is 18,500. Please pay within 15 days. Thanks, Farah";
const PARTS = [
  { id: "format", name: "Name the exact fields", text: "Reply with JSON only, using the fields vendor, amount and due_date." },
  { id: "unknown", name: "Allow “not stated”", text: "If the email doesn't say something, use null. Never guess." },
  { id: "example", name: "Show one example", text: 'Example: "Total 900, due 4 May. Ravi" gives {"vendor": "Ravi", "amount": 900, "due_date": "4 May"}' },
] as const;
type Id = (typeof PARTS)[number]["id"];

/** Works out a likely answer from which parts are switched on. The three checks are the point: you can see which part fixes what. */
function answer(on: Set<Id>) {
  const due = on.has("unknown") ? "null" : '"15 April"';
  const amount = on.has("example") ? "18500" : '"18,500"';
  const text = on.has("format")
    ? `{\n  "vendor": "Farah",\n  "amount": ${amount},\n  "due_date": ${due}\n}`
    : `Sure! This is an invoice from Farah for ${on.has("example") ? "18500" : "18,500"}. ${on.has("unknown") ? "No due date is given, only “within 15 days”." : "It's due on 15 April."} Let me know if you need anything else!`;
  return {
    text,
    checks: [
      { name: "A program can read it", ok: on.has("format"), why: on.has("format") ? "It's JSON and nothing else." : "It's a chatty sentence, so code can't use it." },
      { name: "Nothing is made up", ok: on.has("unknown"), why: on.has("unknown") ? "The email gives no date, so it says so." : "15 April isn't in the email. The model guessed." },
      { name: "The amount is a number", ok: on.has("example") && on.has("format"), why: on.has("example") && on.has("format") ? "18500, ready to add up." : "It's text with a comma, or buried in a sentence." },
    ],
  };
}

export function PromptBench() {
  const [on, setOn] = useState<Set<Id>>(new Set());
  const result = answer(on);
  const passed = result.checks.filter((c) => c.ok).length;
  const toggle = (id: Id) => setOn((set) => { const next = new Set(set); if (!next.delete(id)) next.add(id); return next; });
  return (
    <div className="grid border border-line bg-surface lg:grid-cols-2" data-piece>
      <div className="p-5 sm:p-7">
        <h3 className="text-lg">Your prompt</h3>
        <p className="mt-4 text-[0.95rem]">Pull the details out of this email.</p>
        <p className="mt-3 border-l-2 border-edge pl-3 text-sm text-muted">{EMAIL}</p>
        <div className="mt-5 grid gap-px border border-line bg-line">
          {PARTS.map((part) => (
            <button key={part.id} type="button" aria-pressed={on.has(part.id)} onClick={() => toggle(part.id)} className="group flex gap-3.5 bg-surface p-4 text-left transition-colors hover:bg-raised aria-pressed:bg-raised">
              <Tick on={on.has(part.id)} />
              <span><span className="block font-semibold leading-snug">{part.name}</span><span className="mt-1 block font-mono text-[0.78rem] leading-relaxed text-low group-aria-pressed:text-muted">{part.text}</span></span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col border-line p-5 max-lg:border-t sm:p-7 lg:border-l">
        <h3 className="text-lg">What comes back</h3>
        <pre key={result.text} className="fade mt-4 min-h-36 whitespace-pre-wrap break-words bg-canvas p-4 font-mono text-[0.85rem] leading-relaxed">{result.text}</pre>
        <ul className="mt-5 grid gap-3">
          {result.checks.map((check) => <li key={check.name} className="flex gap-3"><Tick on={check.ok} /><span className="text-[0.95rem] leading-snug">{check.name}<span className="mt-0.5 block text-sm text-muted">{check.why}</span></span></li>)}
        </ul>
        <p role="status" className="mt-auto pt-6 text-sm text-low"><span className="font-mono text-ink">{passed} of 3</span> checks pass. These answers are written by us to show the pattern, not generated live.</p>
      </div>
    </div>
  );
}
