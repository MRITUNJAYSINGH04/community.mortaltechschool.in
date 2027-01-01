/* Saves a small picture, such as a cover, in the database. */
import { answer, Problem, requireAdmin } from "@/lib/http";
import { saveImage } from "@/lib/store";

/** Goes by what the file really contains, not by what the browser says it is. SVG is left out because it can hold scripts. */
function typeOf(data: Buffer): string | null {
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (data.subarray(0, 4).toString("latin1") === "RIFF" && data.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  return null;
}

export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("any");
    if (Number(request.headers.get("content-length")) > 1_000_000) throw new Problem(413, "Pictures can be up to 1 MB.");
    const data = Buffer.from(await request.arrayBuffer());
    if (data.length > 1_000_000) throw new Problem(413, "Pictures can be up to 1 MB.");
    const type = typeOf(data);
    if (!type) throw new Problem(400, "Use a JPG, PNG or WebP picture.");
    return Response.json({ url: `/api/images/${await saveImage(type, data)}` });
  });
