import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CertificatePage, certificateMeta } from "@/components/certificate-page";
import { findCertificate } from "@/lib/certificate-files";

type Props = { params: Promise<{ id: string }> };

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => certificateMeta(await findCertificate((await params).id).catch(() => undefined));

/** Looks a certificate up by its ID, then moves to its own address. */
export default async function Page({ params }: Props) {
  const found = await findCertificate((await params).id);
  if (found?.path) redirect(`/${found.path}`);
  return <CertificatePage found={found} />;
}
