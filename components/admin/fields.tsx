/* Admin: the small form parts many editors share. */
"use client";

import { useState, type ChangeEvent } from "react";
import { uploadFile } from "@/lib/upload";
import { parseDrive, parseWeb } from "@/lib/links";
import type { EditorFile } from "@/lib/store";
import { Icon } from "../ui";

export function Files({ files, onChange }: { files: EditorFile[]; onChange: (edit: (files: EditorFile[]) => void) => void }) {
  const [state, setState] = useState("");
  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const chosen = [...(event.target.files ?? [])];
    event.target.value = "";
    for (const file of chosen) {
      setState(`Uploading ${file.name}`);
      const reply = await uploadFile(file, "file", (n) => setState(`Uploading ${file.name}: ${n}%`));
      if (!reply.ok) return setState(reply.message);
      onChange((d) => { d.push({ id: null, title: file.name.replace(/\.[a-z0-9]{1,8}$/i, ""), link: `upload:${reply.file.id}` }); });
    }
    setState("");
  }
  return (
    <>
      <ul className="grid gap-2">
        {files.map((file, i) => {
          const uploaded = file.link.startsWith("upload:"), wrong = !uploaded && file.link.trim() !== "" && !parseDrive(file.link) && (!parseWeb(file.link) || /(drive|docs)\.google\.com/.test(file.link));
          return (
            <li key={file.id ?? `new-${i}`}>
              <div className="flex flex-wrap gap-2">
                <input aria-label={`Name of file ${i + 1}`} className="field min-w-0 flex-1 basis-44" placeholder="Name students see" value={file.title} onChange={(e) => onChange((d) => { d[i]!.title = e.target.value; })} />
                {uploaded ? <span className="field flex min-w-0 flex-1 basis-44 items-center text-sm text-muted">Uploaded here</span> : <input aria-label={`Link for file ${i + 1}`} aria-invalid={wrong} className="field min-w-0 flex-1 basis-44 font-mono text-sm" placeholder="Google Drive file, or any https:// link" value={file.link} onChange={(e) => onChange((d) => { d[i]!.link = e.target.value; })} />}
                <button type="button" className="btn btn-small" onClick={() => onChange((d) => { d.splice(i, 1); })}>Remove<span className="sr-only"> {file.title}</span></button>
              </div>
              {wrong && <p className="mt-1 text-sm text-warn">{file.link.includes("/folders/") ? "This is a folder. Link to a single file, such as a ZIP." : "This isn't a Google Drive file or an https:// link."}</p>}
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="btn btn-small btn-main focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-signal">Upload files<input type="file" multiple className="sr-only" onChange={upload} /></label>
        <button type="button" className="btn btn-small" onClick={() => onChange((d) => { d.push({ id: null, title: "", link: "" }); })}>Add a link</button>
        <span role="status" className="text-sm text-muted">{state || "Up to 50 MB each"}</span>
      </div>
    </>
  );
}

export function Arrows({ name, index, count, disabled, onMove }: { name: string; index: number; count: number; disabled?: boolean; onMove: (to: number) => void }) {
  return (
    <span className="flex">
      <button type="button" className="size-10 rounded-lg lg:size-9 text-muted hover:bg-raised hover:text-ink disabled:opacity-30" disabled={disabled || index === 0} onClick={() => onMove(index - 1)} aria-label={`Move ${name} up`}><Icon name="up" className="m-auto size-[18px]" /></button>
      <button type="button" className="size-10 rounded-lg lg:size-9 text-muted hover:bg-raised hover:text-ink disabled:opacity-30" disabled={disabled || index === count - 1} onClick={() => onMove(index + 1)} aria-label={`Move ${name} down`}><Icon name="chevron" className="m-auto size-[18px]" /></button>
    </span>
  );
}

export function Text({ label, value, onChange, note, placeholder, list }: { label: string; value: string; onChange: (value: string) => void; note?: string; placeholder?: string; list?: string }) {
  return <label className="block"><span className="label">{label}</span><input className="field" list={list} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />{note && <span className="mt-1 block text-sm text-low">{note}</span>}</label>;
}

export function Money({ label, value, onChange }: { label: string; value: number | null; onChange: (value: number | null) => void }) {
  return <label className="block"><span className="label">{label}</span><input className="field font-mono" type="number" min={0} step="0.01" value={value ?? ""} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} /></label>;
}

export function Lines({ label, value, onChange }: { label: string; value: string[]; onChange: (value: string[]) => void }) {
  const [text, setText] = useState(value.join("\n"));
  return <label className="block"><span className="label">{label} <span className="font-normal text-muted">(one per line)</span></span><textarea rows={4} className="field" value={text} onChange={(e) => { setText(e.target.value); onChange(e.target.value.split("\n").map((l) => l.trim()).filter(Boolean)); }} /></label>;
}
