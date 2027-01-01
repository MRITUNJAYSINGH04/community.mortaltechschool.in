/* Admin: a field for a picture. */
"use client";

import { useState, type ChangeEvent } from "react";
import { uploadPicture } from "@/lib/picture";
import { Text } from "./fields";

export const showable = (v = "") => (/^(https:\/\/.|\/api\/images\/)/.test(v) ? v : "");

/** A picture that is uploaded, or pasted as a link. */
export function Picture({ label, value, note, onChange }: { label: string; value: string; note: string; onChange: (value: string) => void }) {
  const [state, setState] = useState("");
  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setState("Uploading…");
    const result = await uploadPicture(file);
    if ("url" in result) { onChange(result.url); setState(""); } else setState(result.problem);
  }
  return (
    <div>
      <Text label={label} value={value} placeholder="https://…" onChange={onChange} note={note} />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="btn btn-small focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-signal">Upload a picture<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={upload} /></label>
        {value && <button type="button" className="btn btn-small" onClick={() => onChange("")}>Remove</button>}
        <span role="status" className="text-sm text-muted">{state}</span>
      </div>
    </div>
  );
}
