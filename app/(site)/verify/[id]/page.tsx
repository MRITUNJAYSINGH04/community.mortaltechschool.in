import type { Metadata } from "next";
import Link from "next/link";
import { Certificate } from "@/components/certificate";
import { CertificateActions } from "@/components/certificate-actions";
import { Status } from "@/components/ui";
import { PASS_PERCENT } from "@/lib/catalog";
import { certificateFacts, findCertificate } from "@/lib/certificate-files";
import { getViewer } from "@/lib/http";
import { SITE } from "@/lib/site-url";
import { indianMonth } from "@/lib/time";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await findCertificate((await params).id).catch(() => undefined);
  if (!found?.valid) return { title: "Check a certificate", robots: { index: false } };
  const title = `${found.name}: ${found.title}`;
  return { title: "Certificate", robots: { index: false }, openGraph: { title, description: "A certificate of completion from Mortal Tech School.", url: `/verify/${found.id}`, images: [{ url: `/verify/${found.id}/certificate.png?share`, width: 1347, height: 952, alt: title }] }, twitter: { card: "summary_large_image" } };
}

export default async function Page({ params }: Props) {
  const [found, viewer] = await Promise.all([findCertificate((await params).id), getViewer()]);
  const issued = found && new Date(found.issued_at);
  return (
    <main className="wrap max-w-5xl py-14">
      {found?.valid ? (
        <>
          <Status doing="CHECKING_ID" done="VERIFIED" plain="Checked against our records" tone="ok" />
          <h1 className="h1 mb-3 mt-2">This certificate is genuine</h1>
          <p className="mb-8 max-w-3xl text-muted">Mortal Tech School issued it to {found.name} for completing at least {PASS_PERCENT}% of the course. It shows course completion and is not an industry certification.</p>
          <Certificate {...certificateFacts(found)} />
          {viewer?.email === found.email && <div className="mt-7"><CertificateActions id={found.id} title={found.title} {...indianMonth(issued!)} url={`${SITE}/verify/${found.id}`} /></div>}
        </>
      ) : (
        <>
          <h1 className="h1 mb-3">{found ? "This certificate is no longer valid" : "We didn't issue this certificate"}</h1>
          <p className="text-muted">{found ? "We issued it, but the course access behind it has since ended." : "Check the ID. It looks like MTS-2026-7K4Q-9XWM."} Questions? Email <a className="link" href="mailto:mortaltechschool@gmail.com">mortaltechschool@gmail.com</a>.</p>
          <Link className="btn mt-6" href="/">Go to the home page</Link>
        </>
      )}
    </main>
  );
}
