/* What a certificate's public page shows. */
import type { Metadata } from "next";
import Link from "next/link";
import { Certificate } from "@/components/certificate";
import { CertificateActions } from "@/components/certificate-actions";
import { Icon } from "@/components/ui";
import { VerifyBox } from "@/components/verify-box";
import { certificateFacts, type Found } from "@/lib/certificate-files";
import { getContent } from "@/lib/content";
import { getViewer } from "@/lib/http";
import { SITE } from "@/lib/site-url";
import { indianMonth } from "@/lib/time";

export function certificateMeta(found: Found | undefined): Metadata {
  if (!found?.valid) return { title: "Verify a certificate", robots: { index: false } };
  const title = `${found.name}: ${found.title}`;
  return { title, robots: { index: false }, openGraph: { title, description: "A certificate of completion from Mortal Tech School.", url: `https://${certificateFacts(found).address}`, images: [{ url: `${SITE}/verify/${found.id}/certificate.png?share`, width: 1347, height: 952, alt: title }] }, twitter: { card: "summary_large_image" } };
}

/** What someone sees after scanning the code or entering a number: who completed what, and nothing else about them. */
export async function CertificatePage({ found }: { found: Found | undefined }) {
  if (!found?.valid) return <NoCertificate ended={Boolean(found)} />;
  const viewer = await getViewer(), facts = certificateFacts(found);
  return (
    <main className="wrap max-w-5xl py-14">
      <p className="flex items-center gap-2.5 font-semibold text-ok"><span className="grid size-8 place-items-center rounded-full bg-ok text-canvas"><Icon name="check" className="size-[18px]" /></span>Verified by Mortal Tech School</p>
      <h1 className="h1 mt-4">{facts.name}</h1>
      <p className="mb-9 mt-3 max-w-3xl text-lg text-muted">completed <strong className="font-semibold text-ink">{facts.title}</strong>. Certificate <span className="font-mono text-ink">{facts.id}</span>.</p>
      <Certificate {...facts} />
      {found.email !== "" && viewer?.email === found.email && <div className="mt-7"><CertificateActions id={found.id} title={found.title} {...indianMonth(new Date(found.issued_at))} url={`https://${facts.address}`} /></div>}
      <p className="mt-8 text-sm text-low">It shows course completion and is not an industry certification.</p>
    </main>
  );
}

/** One person with more than one certificate. */
export function CertificateList({ found }: { found: Found[] }) {
  return (
    <main className="wrap max-w-3xl py-14">
      <p className="font-semibold text-ok">Verified by Mortal Tech School</p>
      <h1 className="h1 mb-8 mt-3">{found[0]!.name}</h1>
      <ul className="panel divide-y divide-line">{found.map((c) => <li key={c.id}><a className="flex flex-wrap items-center gap-x-5 gap-y-1 px-6 py-5 hover:bg-raised" href={`${SITE}/${c.path}`}><span className="min-w-0 flex-1 basis-64 font-semibold">{c.title}</span><span className="font-mono text-sm text-low">{certificateFacts(c).id}</span></a></li>)}</ul>
    </main>
  );
}

export async function NoCertificate({ ended, wait }: { ended?: boolean; wait?: boolean }) {
  const { links: { email } } = await getContent();
  return (
    <main className="wrap max-w-3xl py-14">
      <h1 className="h1 mb-3">{wait ? "That's a lot of checks" : ended ? "This certificate is no longer valid" : "There is no certificate here"}</h1>
      <p className="max-w-2xl text-muted">{wait ? "Please wait a few minutes, then try again." : ended ? "We issued it, but the course access behind it has since ended." : "We haven't issued this certificate. Check the number, and if it's right, don't rely on it as proof."} Questions? Email <a className="link" href={`mailto:${email}`}>{email}</a>.</p>
      {!wait && <div className="mt-8"><VerifyBox /></div>}
      <p className="mt-8"><Link className="btn" href="/">Go to the home page</Link></p>
    </main>
  );
}
