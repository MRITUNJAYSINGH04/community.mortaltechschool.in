import { certificatePdf, findCertificate } from "@/lib/certificate-files";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const found = await findCertificate((await params).id);
  if (!found?.valid) return new Response("We have no valid certificate with this ID.", { status: 404 });
  return new Response(new Uint8Array(await certificatePdf(found)), { headers: { "Content-Type": "application/pdf", "Cache-Control": "public, max-age=3600", "Content-Disposition": `attachment; filename="${found.id}.pdf"` } });
}
