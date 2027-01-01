/* /verify/482913: finds a certificate by its number and moves to its own address. */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CertificatePage, certificateMeta, NoCertificate } from "@/components/certificate-page";
import { findCertificate, mayCheck } from "@/lib/certificate-files";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = certificateMeta(undefined);

/** Looks a certificate up by its number, then moves to its own address. */
export default async function Page({ params }: Props) {
  if (!(await mayCheck())) return <NoCertificate wait />;
  const found = await findCertificate((await params).id);
  if (found?.path) redirect(`/${found.path}`);
  return <CertificatePage found={found} />;
}
