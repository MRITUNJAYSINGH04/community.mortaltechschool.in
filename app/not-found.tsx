/* Shown when a page doesn't exist. */
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="wrap grid min-h-dvh content-center justify-items-start gap-5">
      <h1 className="h2">We can&apos;t find that page</h1>
      <p className="text-muted">The link may be old, or the course may have been renamed.</p>
      <Link className="btn btn-main" href="/courses">See all courses</Link>
    </main>
  );
}
