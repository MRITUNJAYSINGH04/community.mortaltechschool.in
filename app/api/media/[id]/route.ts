import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { answer, Problem, uuid } from "@/lib/http";
import { cloudStorage, getMedia, isLink, localPath } from "@/lib/storage";

/** Serves an uploaded file on your own computer, through the same kind of short-lived address Supabase gives on the live site. */
export const GET = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  answer(request, async () => {
    const id = uuid.safeParse((await params).id), asked = new URL(request.url).searchParams, as = asked.get("as") ?? "";
    const media = !cloudStorage() && id.success && isLink(id.data, Number(asked.get("until")), as, asked.get("sign") ?? "") ? await getMedia(id.data) : null;
    if (!media) throw new Problem(404, "This link has run out.");
    return new Response(Readable.toWeb(createReadStream(localPath(media))) as never, {
      headers: { "Content-Type": media.type, "Content-Length": String(media.size), "Cache-Control": "private, no-store", ...(as && { "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(as)}` }) },
    });
  });
