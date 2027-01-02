/* Plays a Google Drive or MP4 video, using a ticket from /api/stream/authorize. */
import { openDriveFile } from "@/lib/drive";
import { answer, getViewer, Problem } from "@/lib/http";
import { unseal } from "@/lib/seal";
import { getVideo } from "@/lib/store";

export const maxDuration = 300;

type Ticket = { video: string; lessonId: string; email: string; until: number };

/** Plays a Drive or MP4 video through our own address. The ticket only works for the person it was made for, and only while they still have the course. */
export const GET = (request: Request, { params }: { params: Promise<{ token: string }> }) =>
  answer(request, async () => {
    const ticket = unseal((await params).token);
    const { video, lessonId, email, until } = ticket ? (JSON.parse(ticket) as Ticket) : { video: "", lessonId: "", email: "", until: 0 };
    if (!video || until < Date.now()) throw new Problem(403, "This video link has expired. Reload the page.");
    if (email) {
      const viewer = await getViewer();
      if (viewer?.email !== email) throw new Problem(403, "Sign in to open your courses.");
      if ((await getVideo(viewer, lessonId))?.video_id !== video) throw new Problem(403, "This lesson isn't part of your courses.");
    }

    const range = request.headers.get("range") ?? "bytes=0-";
    const found = video.startsWith("drive:") ? await openDriveFile(video.slice(6), range) : await openFile(video.slice(4), range);
    if (!found) throw new Problem(502, "We couldn't open this video. Email us and we'll fix it.");
    const headers = new Headers({ "Content-Type": found.type.startsWith("video/") ? found.type : "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "private, no-store", "Content-Disposition": "inline" });
    if (found.size) headers.set("Content-Length", found.size);
    if (found.range) headers.set("Content-Range", found.range);
    return new Response(found.body, { status: found.range ? 206 : 200, headers });
  });

async function openFile(url: string, range: string) {
  let reply: Response | null = null;
  // Each place it is sent on to has to be a public https address too.
  for (let hop = 0, at = url; hop < 5; hop++) {
    const to = new URL(at);
    if (to.protocol !== "https:" || !/\.[a-z]{2,}$/i.test(to.hostname) || /\.(local|internal|localhost)$/i.test(to.hostname)) return null;
    reply = await fetch(to, { headers: { Range: range }, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(280_000) });
    const next = reply.status >= 300 && reply.status < 400 ? reply.headers.get("location") : null;
    if (!next) break;
    void reply.body?.cancel().catch(() => {});
    at = new URL(next, to).href;
  }
  if (!reply?.ok || !reply.body) return null;
  return { body: reply.body, type: reply.headers.get("content-type") ?? "video/mp4", size: reply.headers.get("content-length"), range: reply.headers.get("content-range") };
}
