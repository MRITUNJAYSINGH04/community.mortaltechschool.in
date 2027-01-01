/* A payment link's page. */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PayForm } from "@/components/pay-form";
import { Traffic } from "@/components/traffic";
import { Logo } from "@/components/ui";
import { getContent } from "@/lib/content";
import { closedWhy, getPayLink } from "@/lib/pay-links";
import { format } from "@/lib/pricing";
import { paymentsReady } from "@/lib/razorpay";

export const metadata: Metadata = { title: "Pay", robots: { index: false } };

/** A payment page made in the admin panel, for a fee, an invoice or anything else. */
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const [link, { links }] = await Promise.all([getPayLink((await params).slug), getContent()]);
  if (!link) notFound();
  const closed = closedWhy(link) || (paymentsReady() ? "" : "Payments are closed right now.");
  return (
    <div className="site">
      <Traffic />
      <header className="border-b border-line"><div className="wrap flex h-[4.25rem] items-center"><Link href="/" className="rounded-lg"><Logo /></Link></div></header>
      <main className="wrap max-w-xl pb-20 pt-10">
        <h1 className="h1">{link.title}</h1>
        {link.payer.name && <p className="mt-2 text-muted">For {link.payer.name}</p>}
        {link.amount !== null && <p className="mt-4 font-display text-4xl font-semibold">{format(link.amount, link.currency)}</p>}
        {link.about && <p className="mt-4 whitespace-pre-line text-muted">{link.about}</p>}
        <div className="panel mt-8 p-6">{closed ? <p className="font-semibold">{closed}</p> : <PayForm link={{ slug: link.slug, amount: link.amount, currency: link.currency, askPhone: link.askPhone, payer: link.payer }} />}</div>
        <p className="mt-5 text-sm text-low">Questions? Write to <a className="link" href={`mailto:${links.email}`}>{links.email}</a>. See our <Link className="link" href="/policies">policies</Link>.</p>
      </main>
    </div>
  );
}
