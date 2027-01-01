/* A certificate's own public page, such as /asha-rao/cybersecurity-ai-defense. The QR code on a certificate opens this. */
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { CertificatePage, certificateMeta } from "@/components/certificate-page";
import { certificateAt } from "@/lib/certificate-files";

type Props = { params: Promise<{ name: string; course: string }> };
const find = async ({ params }: Props) => { const { name, course } = await params; return certificateAt(`${name}/${course}`); };

export const generateMetadata = async (props: Props): Promise<Metadata> => certificateMeta(await find(props).catch(() => undefined));

/** mortaltechschool.in/asha-rao/cybersecurity-ai-defense: the page the code on a certificate opens. */
export default async function Page(props: Props) {
  const found = await find(props), { name, course } = await props.params;
  if (!found) notFound();
  if (found.path !== `${name}/${course}`) permanentRedirect(`/${found.path}`);
  return <CertificatePage found={found} />;
}
