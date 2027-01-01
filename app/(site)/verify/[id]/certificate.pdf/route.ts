/* Gives a certificate as a PDF. */
import { certificatePdf, findCertificate, mayCheck, tooMany } from "@/lib/certificate-files";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await mayCheck())) return tooMany();
  const found = await findCertificate((await params).id);
  if (!found?.valid) return new Response("We have no valid certificate with this number.", { status: 404 });
  return new Response(new Uint8Array(await certificatePdf(found)), { headers: { "Content-Type": "application/pdf", "Cache-Control": "public, max-age=3600", "Content-Disposition": `attachment; filename="${found.id}.pdf"` } });
}
