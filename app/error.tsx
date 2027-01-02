/* Shown when a page breaks. */
"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => console.error("This page broke:", error), [error]);
  return (
    <main className="wrap grid min-h-[70dvh] content-center justify-items-start gap-5">
      <h1 className="h2">This page didn&apos;t load</h1>
      <p className="text-muted">Something went wrong on our side. Try again, or email <a className="link" href="mailto:mortaltechschool@gmail.com">mortaltechschool@gmail.com</a>.</p>
      {/* A plain link, so the home page starts afresh. */}
      <div className="flex flex-wrap gap-3"><button type="button" className="btn btn-main" onClick={() => retry()}>Try again</button><a className="btn" href="/">Go to the home page</a></div>
    </main>
  );
}
