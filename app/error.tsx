/* Shown when a page breaks. */
"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="wrap grid min-h-[70dvh] content-center justify-items-start gap-5">
      <h1 className="h2">This page didn&apos;t load</h1>
      <p className="text-muted">Something went wrong on our side. Try again, or email <a className="link" href="mailto:mortaltechschool@gmail.com">mortaltechschool@gmail.com</a>.</p>
      <button type="button" className="btn btn-main" onClick={reset}>Try again</button>
    </main>
  );
}
