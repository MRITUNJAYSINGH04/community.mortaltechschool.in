/* A student's own address, such as asha-rao.mortaltechschool.in, with every certificate they have. */
import type { Metadata } from "next";
import { CertificateList, CertificatePage, certificateMeta, NoCertificate } from "@/components/certificate-page";
import { certificatesOf } from "@/lib/certificate-files";

type Props = { params: Promise<{ name: string }> };
const find = async ({ params }: Props) => certificatesOf((await params).name);

export const generateMetadata = async (props: Props): Promise<Metadata> => certificateMeta((await find(props).catch(() => []))[0]);

/** What opens at asha-rao.mortaltechschool.in. proxy.ts sends those visits here. */
export default async function Page(props: Props) {
  const found = await find(props);
  return !found.length ? <NoCertificate /> : found.length === 1 ? <CertificatePage found={found[0]} /> : <CertificateList found={found} />;
}
