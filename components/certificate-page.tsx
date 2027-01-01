import type { Metadata } from "next";
import Link from "next/link";
import { Certificate } from "@/components/certificate";
import { CertificateActions, FixName } from "@/components/certificate-actions";
import { Icon } from "@/components/ui";
import { certificateFacts, type Found } from "@/lib/certificate-files";
import { getContent } from "@/lib/content";
import { getViewer } from "@/lib/http";
import { INSTRUCTOR } from "@/lib/site";
import { indianMonth } from "@/lib/time";

export function certificateMeta(found: Found | undefined): Metadata {
  if (!found?.valid) return { title: "Check a certificate", robots: { index: false } };
  const title = `${found.name}: ${found.title}`;
  return { title, robots: { index: false }, openGraph: { title, description: "A certificate of completion from Mortal Tech School.", url: `https://${certificateFacts(found).address}`, images: [{ url: `/verify/${found.id}/certificate.png?share`, width: 1347, height: 952, alt: title }] }, twitter: { card: "summary_large_image" } };
}

/** What someone sees after scanning the code: the answer first, then the facts as text, then the certificate itself. */
export async function CertificatePage({ found }: { found: Found | undefined }) {
  if (!found?.valid) return <NoCertificate ended={Boolean(found)} />;
  const viewer = await getViewer(), { links: { email } } = await getContent(), facts = certificateFacts(found);
  const rows: [string, string][] = [["Name", facts.name], ["Course", facts.title], ["Issued on", facts.date], ["Issued by", `Mortal Tech School (${INSTRUCTOR.name})`], ["Certificate ID", facts.id], ["Address", facts.address]];
  return (
    <main className="wrap max-w-5xl py-14">
      <p className="flex items-center gap-2.5 font-semibold text-ok"><span className="grid size-8 place-items-center rounded-full bg-ok text-canvas"><Icon name="check" className="size-[18px]" /></span>Verified by Mortal Tech School</p>
      <h1 className="h1 mb-3 mt-4">This certificate is genuine</h1>
      <p className="mb-8 max-w-3xl text-muted">We issued it to {found.name} {found.percent ? `for completing at least ${found.percent}% of the course` : "for meeting the completion requirements of the course"}. This page comes straight from our records.</p>
      <dl className="panel mb-10 grid gap-x-10 px-5 sm:grid-cols-2 sm:px-7">
        {rows.map(([name, value]) => <div key={name} className="border-b border-line py-4 sm:[&:nth-last-child(2)]:border-b-0 last:border-b-0"><dt className="text-sm text-low">{name}</dt><dd className="mt-0.5 break-words font-semibold">{value}</dd></div>)}
      </dl>
      <Certificate {...facts} />
      {viewer?.email === found.email && (
        <div className="mt-7"><CertificateActions id={found.id} title={found.title} {...indianMonth(new Date(found.issued_at))} url={`https://${facts.address}`} />{!found.old_path && <FixName id={found.id} name={found.name} />}</div>
      )}
      <p className="mt-8 max-w-3xl text-sm text-low">It shows course completion and is not an industry certification. Questions? Email <a className="link" href={`mailto:${email}`}>{email}</a>.</p>
    </main>
  );
}

export async function NoCertificate({ ended }: { ended?: boolean }) {
  const { links: { email } } = await getContent();
  return (
  <main className="wrap max-w-5xl py-14">
    <h1 className="h1 mb-3">{ended ? "This certificate is no longer valid" : "There is no certificate here"}</h1>
    <p className="max-w-2xl text-muted">{ended ? "We issued it, but the course access behind it has since ended." : "We haven't issued a certificate at this address. If someone gave it to you as proof, don't rely on it."} Questions? Email <a className="link" href={`mailto:${email}`}>{email}</a>.</p>
    <div className="mt-6 flex flex-wrap gap-3"><Link className="btn" href="/verify">Check a certificate ID</Link><Link className="btn" href="/">Go to the home page</Link></div>
  </main>
  );
}
