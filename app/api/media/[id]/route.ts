/* Hands out an uploaded file through an address that only works for a while: for Instagram and Facebook to fetch a picture that is on Google Drive, for the admin's preview of a Drive video, and for everything on your own computer. */
import { answer, Problem, uuid } from "@/lib/http";
import { getMedia, isLink, openMedia } from "@/lib/storage";

export const maxDuration = 300;

/** Parts can be asked for, because video players read a big file bit by bit. */
const give = (request: Request, params: Promise<{ id: string }>) =>
  answer(request, async () => {
    const id = uuid.safeParse((await params).id), asked = new URL(request.url).searchParams, as = asked.get("as") ?? "";
    const media = id.success && isLink(id.data, Number(asked.get("until")), as, asked.get("sign") ?? "") ? await getMedia(id.data) : null;
    if (!media) throw new Problem(404, "This link has run out.");
    const headers = { "Content-Type": media.type, "Accept-Ranges": "bytes", "Cache-Control": "private, no-store", ...(as && { "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(as)}` }) };
    if (request.method === "HEAD") return new Response(null, { headers: { ...headers, "Content-Length": String(media.size) } });
    const range = request.headers.get("range")?.match(/^bytes=\d+-\d*$/)?.[0], file = await openMedia(media, range);
    if (!file) throw new Problem(502, "This file can't be read right now.");
    return new Response(file.body, { status: file.range ? 206 : 200, headers: { ...headers, ...((file.size ?? !file.range) && { "Content-Length": file.size ?? String(media.size) }), ...(file.range && { "Content-Range": file.range }) } });
  });
type Context = { params: Promise<{ id: string }> };
export const GET = (request: Request, { params }: Context) => give(request, params);
export const HEAD = (request: Request, { params }: Context) => give(request, params);
