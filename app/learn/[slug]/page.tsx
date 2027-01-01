/* The class room, for people who have the course. components/learn-room.tsx draws it. */
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LearnRoom } from "@/components/learn-room";
import { getContent } from "@/lib/content";
import { getViewer } from "@/lib/http";
import { contact } from "@/lib/phone";
import { hasAccount, type Viewer } from "@/lib/session";
import { ReviewForm } from "@/components/review-form";
import { myReview } from "@/lib/reviews";
import { getLearnPage } from "@/lib/store";
import { getUser } from "@/lib/users";

export const metadata: Metadata = { title: "Learn", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const viewer = await getViewer();
  if (!viewer) redirect(`/login?next=${encodeURIComponent(`/learn/${slug}`)}`);
  return <Suspense fallback={<Loading />}><Room viewer={viewer} slug={slug} /></Suspense>;
}

async function Room({ viewer, slug }: { viewer: Viewer; slug: string }) {
  const [page, user, { instructor, links }] = await Promise.all([getLearnPage(viewer, slug), !hasAccount(viewer) ? undefined : getUser(viewer.email).catch(() => undefined), getContent()]);
  const mine = page ? await myReview(viewer, page.id).catch(() => null) : null;
  if (page) return <><LearnRoom page={page} name={user?.name ?? ""} who={{ ...instructor, youtube: links.youtube, instagram: links.founder }} />{!page.readOnly && <div className="wrap max-w-4xl pb-16"><ReviewForm productId={page.id} title={page.title} name={user?.name ?? ""} mine={mine} /></div>}</>;
  if (!hasAccount(viewer))
    return (
      <main className="wrap max-w-2xl py-20">
        <h1 className="h1">Sign in to open this</h1>
        <p className="mt-4 text-muted">You&apos;re signed in from a purchase, which only opens that one order. Sign in, or create an account with the same email, to see everything you own. If you paid twice for the same thing, write to us and we&apos;ll refund one.</p>
        <Link className="btn btn-main mt-7" href={`/login?next=${encodeURIComponent(`/learn/${slug}`)}`}>Sign in</Link>
      </main>
    );
  return (
    <main className="wrap max-w-2xl py-20">
      <h1 className="h1">This course isn&apos;t in your account</h1>
      <p className="mt-4 text-muted">You&apos;re signed in as {contact(viewer.email)}. If you bought it with another email, sign in with that one.</p>
      <div className="mt-7 flex flex-wrap gap-3"><Link className="btn btn-main" href="/login">Use another email</Link><Link className="btn" href="/dashboard">My learning</Link></div>
    </main>
  );
}

const Loading = () => (
  <div role="status" aria-label="Loading your course">
    <div className="flex h-16 items-center gap-4 border-b border-line bg-surface px-6"><div className="skeleton h-9 w-28" /><div className="skeleton h-5 w-64 max-sm:hidden" /></div>
    <div className="grid lg:grid-cols-[minmax(0,1fr)_24.5rem]">
      <div className="mx-auto w-full max-w-[70rem] lg:px-8 lg:pt-6"><div className="skeleton aspect-video w-full" /><div className="px-5 lg:px-0"><div className="skeleton mt-6 h-4 w-48" /><div className="skeleton mt-3 h-8 w-3/4" /></div></div>
      <div className="hidden border-l border-line bg-surface p-5 lg:block">{[...Array(9).keys()].map((i) => <div key={i} className="skeleton mb-3 h-12" />)}</div>
    </div>
  </div>
);
