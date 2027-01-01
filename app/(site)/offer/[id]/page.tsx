/* The link for a price made for one person. It asks them to sign in with the right email, then opens the product. */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getViewer } from "@/lib/http";
import { getOffer } from "@/lib/offers";
import { contact } from "@/lib/phone";
import { hasAccount } from "@/lib/session";

export const metadata: Metadata = { title: "A price for you", robots: { index: false } };

/** Enough for the right person to know which account to use, and too little for anyone else. */
const hint = (who: string) => { const [name = "", host] = who.split("@"); return host ? `${name.slice(0, 2)}•••@${host}` : `•••${who.slice(-3)}`; };

/** The link an admin shares after making a price for one person. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const offer = /^[0-9a-f-]{36}$/.test(id) ? await getOffer(id) : null;
  if (!offer) notFound();
  const viewer = await getViewer().catch(() => null), next = encodeURIComponent(`/offer/${id}`), page = `/${offer.hidden ? "p" : "courses"}/${offer.slug}`;
  if (hasAccount(viewer) && viewer.email === offer.email) redirect(page);
  return (
    <main className="wrap max-w-2xl py-20">
      <h1 className="h1">A price made for you</h1>
      <p className="mt-4 text-lg text-muted">{offer.product}</p>
      <p className="mt-4 text-muted">It belongs to <strong className="text-ink">{hint(contact(offer.email))}</strong>. Sign in with that email, and your price shows on the page.</p>
      {hasAccount(viewer) && <p className="mt-4 text-muted">You&apos;re signed in as {contact(viewer.email)}, which is a different account.</p>}
      <div className="mt-7 flex flex-wrap gap-3"><Link className="btn btn-main" href={`/login?next=${next}`}>{hasAccount(viewer) ? "Use another email" : "Sign in"}</Link><Link className="btn" href={`/login?new=1&next=${next}`}>Create an account</Link></div>
    </main>
  );
}
