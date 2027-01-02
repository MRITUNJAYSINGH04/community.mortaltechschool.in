"use client";

import { useEffect, useRef, type ChangeEvent } from "react";
import { uploadPicture } from "@/lib/picture";

/** What each button puts before and after the chosen text, whether it works on whole lines, and what it writes when nothing is chosen. */
const TOOLS: [name: string, sign: string, look: string, before: string, after: string, wholeLines: boolean, sample: string][] = [
  ["Bold", "B", "font-bold", "**", "**", false, "text"], ["Italic", "I", "italic", "*", "*", false, "text"], ["Heading", "H", "font-semibold", "## ", "", true, "Heading"],
  ["List", "• List", "", "- ", "", true, "First point"], ["Numbered list", "1. List", "", "1. ", "", true, "First step"],
];

/** A text box with buttons for the usual formatting. It writes Markdown, which the page draws safely. */
export function RichText({ label, value, max, onChange }: { label: string; value: string; max: number; onChange: (value: string) => void }) {
  const box = useRef<HTMLTextAreaElement>(null), now = useRef(value);
  useEffect(() => { now.current = value; }); // a picture can take a while to upload, and the text may have changed by then
  function put(before: string, after = "", wholeLines = false, sample = "text") {
    const el = box.current, value = now.current;
    if (!el) return alert("The picture was ready after you left the description. Add it again.");
    let { selectionStart: from, selectionEnd: to } = el;
    if (wholeLines) { from = value.lastIndexOf("\n", from - 1) + 1; const end = value.indexOf("\n", to); to = end < 0 ? value.length : end; }
    const chosen = value.slice(from, to) || sample;
    const text = wholeLines ? chosen.split("\n").map((line, i) => before.replace("1", String(i + 1)) + line).join("\n") : before + chosen + after;
    onChange(value.slice(0, from) + text + value.slice(to));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(from, from + text.length); });
  }
  async function picture(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const reply = await uploadPicture(file);
    if ("url" in reply) put(`\n![Picture](${reply.url})\n`, "", false, ""); else alert(reply.problem);
  }
  function link() {
    const url = prompt("Paste the link (https://…)")?.trim();
    if (url?.startsWith("https://")) put("[", `](${url})`);
  }
  return (
    <div>
      <span className="label" id="rich-label">{label}</span>
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap gap-1 rounded-t-md border border-b-0 border-edge bg-surface p-1.5">{TOOLS.map(([name, sign, look, ...how]) => <button key={name} type="button" title={name} aria-label={name} className={`min-h-9 min-w-9 rounded px-2.5 text-sm text-muted hover:bg-raised hover:text-ink ${look}`} onClick={() => put(...how)}>{sign}</button>)}<button type="button" className="min-h-9 rounded px-2.5 text-sm text-muted hover:bg-raised hover:text-ink" onClick={link}>Link</button><label title="Picture" className="grid min-h-9 cursor-pointer place-items-center rounded px-2.5 text-sm text-muted focus-within:outline-2 focus-within:outline-signal hover:bg-raised hover:text-ink">Picture<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={picture} /></label></div>
      <textarea ref={box} aria-labelledby="rich-label" rows={10} maxLength={max} className="field !rounded-t-none" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
