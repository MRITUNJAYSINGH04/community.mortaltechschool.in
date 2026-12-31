import { allow } from "@/lib/db";
import { record } from "@/lib/events";
import { answer, clientIp, getViewer, Problem, sendToSheet, uuid } from "@/lib/http";
import { page } from "@/lib/message-page";
import { getLesson, getPreviewText } from "@/lib/store";

/**
 * With ?open, sends an enrolled student on to a lesson's lab or tool, so the address itself never appears in the page.
 * Without it, returns the text of a free preview.
 */
export async function GET(request: Request, { params }: { params: Promise<{ lessonId: string }> }) {
  const opening = new URL(request.url).searchParams.has("open");
  const reply = await answer(request, async () => {
    const id = uuid.safeParse((await params).lessonId);
    if (!id.success) throw new Problem(404, "That lesson was not found.");
    const viewer = await getViewer();
    if (!(await allow(`lesson:${viewer?.email ?? clientIp(request)}`, 120, 60))) throw new Problem(429, "You've opened a lot of lessons this hour. Try again soon.");
    if (!opening) {
      const preview = await getPreviewText(id.data);
      if (!preview) throw new Problem(404, "This lesson isn't a free preview.");
      return Response.json(preview, { headers: { "Cache-Control": "no-store" } });
    }
    const lesson = (viewer && (await getLesson(viewer, id.data))) || (await getPreviewText(id.data));
    if (!lesson?.link) throw new Problem(403, viewer ? "This lesson isn't part of your courses." : "Sign in to open your courses.");
    if (viewer) await record("PRODUCT_DOWNLOAD", { email: viewer.email, id: id.data, title: lesson.title, meta: { kind: "link" } });
    sendToSheet();
    return new Response(null, { status: 302, headers: { Location: lesson.link, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  });
  return opening ? page(request, reply) : reply;
}
