/* The strip above a course that says when its next live class is. */
"use client";

import { useSyncExternalStore } from "react";

const quiet = () => () => {};

/** Coming live classes, in the student's own time. */
export function LiveClasses({ classes }: { classes: { title: string; at: string; link: string }[] }) {
  // Only the browser knows the student's clock, so the server draws nothing here.
  const here = useSyncExternalStore(quiet, () => true, () => false);
  if (!here) return null;
  return (
    <section aria-label="Live classes" className="border-b border-line bg-surface px-5 py-3 sm:px-6"><ul className="grid gap-2">{classes.map((c) => (
      <li key={c.at + c.title} className="flex flex-wrap items-center gap-x-5 gap-y-1.5"><span className="text-sm font-semibold text-signal">Live class</span><span className="min-w-0 flex-1 basis-48 font-medium">{c.title}<span className="ml-3 text-sm font-normal text-muted">{new Date(c.at).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span></span><a href={c.link} target="_blank" rel="noopener noreferrer" className="btn btn-small">Join</a></li>
    ))}</ul></section>
  );
}
