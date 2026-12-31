import { z } from "zod";
import { allow } from "@/lib/db";
import { answer, clientIp, getViewer, Problem, read, uuid } from "@/lib/http";
import { getPreview, getVideo } from "@/lib/store";

/** The only place a video ID leaves the server: one lesson at a time, to someone enrolled in it. Free previews are open to everyone. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const { lessonId } = await read(request, z.object({ lessonId: uuid }));
    const noStore = { headers: { "Cache-Control": "no-store" } };
    const viewer = await getViewer();
    if (!viewer) {
      if (!(await allow(`preview:${clientIp(request)}`, 60, 60))) throw new Problem(429, "You've opened a lot of previews this hour. Try again soon.");
      const preview = await getPreview(lessonId);
      if (!preview) throw new Problem(401, "Sign in to open your courses.");
      return Response.json({ video: preview.video_id, mark: "" }, noStore);
    }
    // Enough for normal study, too few to copy a whole course in one go.
    if (!(await allow(`stream:${viewer.email}`, 60, 60))) throw new Problem(429, "You've opened a lot of lessons this hour. Take a break and try again soon.");
    const video = await getVideo(viewer, lessonId);
    const preview = video ? undefined : await getPreview(lessonId);
    if (preview) return Response.json({ video: preview.video_id, mark: "" }, noStore);
    if (!video) throw new Problem(403, "This lesson isn't part of your courses.");
    return Response.json({ video: video.video_id, mark: `${viewer.email} · ${video.order_id ?? "access granted"}` }, noStore);
  });
