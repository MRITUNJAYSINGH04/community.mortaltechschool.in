import { answer, Problem, uuid } from "@/lib/http";
import { getImage } from "@/lib/store";

/** Cover pictures uploaded in the admin panel. They never change, so browsers and Vercel can keep them. */
export const GET = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  answer(request, async () => {
    const id = uuid.safeParse((await params).id);
    const image = id.success ? await getImage(id.data) : undefined;
    if (!image) throw new Problem(404, "That picture was not found.");
    return new Response(new Uint8Array(image.data), { headers: { "Content-Type": image.type, "Cache-Control": "public, max-age=31536000, immutable", "Content-Security-Policy": "default-src 'none'" } });
  });
