/* Checks that someone may watch a lesson, then gives the player what it needs for that one video. */
import { z } from "zod";
import { allow } from "@/lib/db";
import { answer, clientIp, getViewer, Problem, read, uuid } from "@/lib/http";
import { seal } from "@/lib/seal";
import { getPreview, getVideo } from "@/lib/store";

const HOURS = 4;

/**
 * Drive and MP4 videos are passed through our own server, so the browser only gets a sealed ticket that stops working after a few hours.
 * YouTube and Vimeo only play inside their own frame, which needs the video's ID, so that ID is sent, encoded, one lesson at a time.
 * Encoding keeps it out of plain sight in the reply. It is not a secret: the YouTube frame itself has to know it.
 */
function source(video: string, lessonId: string, email: string) {
  if (video.startsWith("vimeo:")) {
    const [id, hash] = video.slice(6).split(":");
    return { type: "vimeo" as const, video: id!, hash };
  }
  if (video.includes(":")) return { type: "file" as const, video: `/api/stream/${seal(JSON.stringify({ video, lessonId, email, until: Date.now() + HOURS * 3_600_000 }))}` };
  return { type: "youtube" as const, video: Buffer.from(video).toString("base64url") };
}

/** The only place a video leaves the server: one lesson at a time, to someone enrolled in it. Free previews are open to everyone. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const { lessonId } = await read(request, z.object({ lessonId: uuid }));
    const noStore = { headers: { "Cache-Control": "no-store" } };
    const viewer = await getViewer();
    if (!viewer) {
      if (!(await allow(`preview:${clientIp(request)}`, 60, 60))) throw new Problem(429, "You've opened a lot of previews this hour. Try again soon.");
      const preview = await getPreview(lessonId);
      if (!preview) throw new Problem(401, "Sign in to open your courses.");
      return Response.json({ ...source(preview.video_id, lessonId, ""), mark: "" }, noStore);
    }
    // Enough for normal study, too few to copy a whole course in one go.
    if (!(await allow(`stream:${viewer.email}`, 60, 60))) throw new Problem(429, "You've opened a lot of lessons this hour. Take a break and try again soon.");
    const video = await getVideo(viewer, lessonId);
    const preview = video ? undefined : await getPreview(lessonId);
    if (preview) return Response.json({ ...source(preview.video_id, lessonId, ""), mark: "" }, noStore);
    if (!video) throw new Problem(403, "This lesson isn't part of your courses.");
    return Response.json({ ...source(video.video_id, lessonId, viewer.email), mark: `${viewer.email} · ${video.order_id ?? "access granted"}` }, noStore);
  });
