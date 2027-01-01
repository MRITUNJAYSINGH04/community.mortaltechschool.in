/* Sets the picture of a YouTube video. */
import { answer, Problem, requireAdmin, uuid } from "@/lib/http";
import { openAccounts } from "@/lib/social";
import { SocialError } from "@/lib/social-api";
import { youtubeThumbnail } from "@/lib/youtube";

export const maxDuration = 60;

/** The browser makes the picture a JPEG first, so it fits in what Vercel takes. */
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    const asked = new URL(request.url).searchParams, id = uuid.parse(asked.get("id")), video = asked.get("video") ?? "";
    if (!/^[\w-]{5,20}$/.test(video)) throw new Problem(404, "That video wasn't found.");
    if (Number(request.headers.get("content-length")) > 4_000_000) throw new Problem(413, "That picture is too big.");
    const picture = await request.arrayBuffer(), start = new Uint8Array(picture.slice(0, 3));
    if (picture.byteLength > 4_000_000 || start[0] !== 0xff || start[1] !== 0xd8 || start[2] !== 0xff) throw new Problem(422, "Choose a picture.");
    const [a] = await openAccounts([id]);
    if (a?.platform !== "youtube") throw new Problem(404, "That channel isn't connected.");
    await youtubeThumbnail(a, video, picture).catch((error) => { throw error instanceof SocialError ? new Problem(422, error.message) : error; });
    return Response.json({ ok: true });
  });
