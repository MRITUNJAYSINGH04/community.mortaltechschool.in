import { certificatePng, findCertificate, mayCheck, tooMany } from "@/lib/certificate-files";

/** The certificate as a picture. `?share` is a smaller one, for link previews. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await mayCheck())) return tooMany();
  const found = await findCertificate((await params).id);
  if (!found?.valid) return new Response("We have no valid certificate with this number.", { status: 404 });
  const small = new URL(request.url).searchParams.has("share");
  return new Response(new Uint8Array(await certificatePng(found, small ? 1.2 : 3)), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600", ...(!small && { "Content-Disposition": `attachment; filename="${found.id}.png"` }) },
  });
}
