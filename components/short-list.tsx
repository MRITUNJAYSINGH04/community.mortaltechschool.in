/* Folds a long list on phones. */
"use client";

import { useState, type ReactNode } from "react";

const FIRST = 5;

/** A list that shows its first five rows on a phone, with a button for the rest, so a long one doesn't push the page away. Wider screens always show all of it. */
export function ShortList({ count, className, children }: { count: number; className: string; children: ReactNode }) {
  const [all, setAll] = useState(false);
  const cut = count > FIRST + 1 && !all;
  return (
    <>
      <ul className={`${className} ${cut ? "max-sm:[&>li:nth-child(n+6)]:hidden" : ""}`}>{children}</ul>
      {cut && <button type="button" className="btn mt-3 w-full sm:hidden" onClick={() => setAll(true)}>Show all {count}</button>}
    </>
  );
}
