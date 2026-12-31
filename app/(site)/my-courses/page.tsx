import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SignOut } from "@/components/sign-out";
import { Cover, Icon, Progress } from "@/components/ui";
import { plural } from "@/lib/catalog";
import { getViewer } from "@/lib/http";
import type { Viewer } from "@/lib/session";
import { listOwned } from "@/lib/store";

export const metadata: Metadata = { title: "My learning", robots: { index: false } };

export default async function Page() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  return (
    <main className="wrap min-h-[70vh] py-12">
      <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="h1">My learning</h1><p className="mt-1.5 break-all text-muted">{viewer.email}</p></div>
        <SignOut url="/api/auth/logout" to="/" />
      </div>
      {viewer.orderId && (
        <p className="panel mb-8 px-5 py-4 text-muted">You&apos;re signed in from your purchase, so only that order shows here. <Link className="link text-ink" href="/login">Sign in with an email code</Link> to see everything you own, on any device.</p>
      )}
      <Suspense fallback={<div role="status" aria-label="Loading your courses" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <div key={i} className="skeleton h-96" />)}</div>}><Owned viewer={viewer} /></Suspense>
    </main>
  );
}

async function Owned({ viewer }: { viewer: Viewer }) {
  const courses = await listOwned(viewer);
  if (!courses.length)
    return (
      <div className="panel px-6 py-14 text-center">
        <p className="font-display text-xl font-bold">Nothing here yet</p>
        <p className="mx-auto mt-2 max-w-md text-muted">There&apos;s nothing under this email. If you bought with a different one, sign in with that.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3"><Link className="btn btn-main" href="/#courses">Explore courses</Link><Link className="btn" href="/login">Use another email</Link></div>
      </div>
    );
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {courses.map((c) => {
        const complete = c.lessons > 0 && c.done >= c.lessons;
        return (
          <li key={c.id} className="panel flex flex-col overflow-hidden transition-colors hover:border-edge">
            <Cover slug={c.slug} kind={c.kind} track={c.track} thumbnail={c.thumbnail} className="border-b border-line" />
            <div className="flex flex-1 flex-col gap-4 p-5">
              <h2 className="text-[1.15rem] leading-snug">{c.title}</h2>
              {c.kind === "course" && c.lessons > 0 && (
                <div>
                  <p className="mb-2 flex justify-between text-sm text-muted"><span>{c.done} of {plural(c.lessons, "lesson")}</span><span className="font-mono">{Math.floor((c.done / c.lessons) * 100)}%</span></p>
                  <Progress done={c.done} total={c.lessons} label={`Progress in ${c.title}`} />
                </div>
              )}
              {c.next && c.kind === "course" && <p className="text-sm text-muted">Next: <span className="text-ink">{c.next}</span></p>}
              {c.files > 0 && <p className="flex items-center gap-2 text-sm text-muted"><Icon name="file" className="size-4 text-low" />{plural(c.files, "download")}</p>}
              <div className="mt-auto flex flex-wrap gap-3 pt-1">
                <Link href={`/learn/${c.slug}`} className={`btn flex-1 ${complete ? "" : "btn-main"}`}>{complete ? "Review" : c.done ? "Continue" : c.kind === "course" ? "Start" : "Open"}<span className="sr-only"> {c.title}</span></Link>
                {c.certificate && <Link className="btn flex-1" href={`/verify/${c.certificate}`}>Certificate</Link>}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
