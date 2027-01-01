/* A button that copies text. */
"use client";

import { useState } from "react";

export function Copy({ text, label = "Copy", className = "btn btn-small" }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className={className} onClick={() => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1800); }, () => {})}><span aria-live="polite">{done ? "Copied" : label}</span></button>;
}
