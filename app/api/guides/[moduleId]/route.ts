/* Downloads a module's study guide as a PDF. */
import { allow } from "@/lib/db";
import { record } from "@/lib/events";
import { guidePdf } from "@/lib/guide-pdf";
import { answer, Problem, requireViewer, sendToSheet, uuid } from "@/lib/http";
import { page } from "@/lib/message-page";
import { getGuide } from "@/lib/store";

export const maxDuration = 60;

/** A module's written lessons as a PDF, for people who have the course. */
export async function GET(request: Request, { params }: { params: Promise<{ moduleId: string }> }) {
  return page(request, await answer(request, async () => {
    const viewer = await requireViewer();
    const id = uuid.safeParse((await params).moduleId);
    const guide = id.success ? await getGuide(viewer, id.data) : undefined;
    if (!guide) throw new Problem(403, "This study guide isn't part of your courses.");
    if (!(await allow(`file:${viewer.email}`, 40, 60))) throw new Problem(429, "That's a lot of downloads this hour. Try again soon.");
    const body = new Uint8Array(await guidePdf(guide));
    await record("PRODUCT_DOWNLOAD", { email: viewer.email, id: id.data!, title: `Study guide: ${guide.module}`, meta: { product: guide.course, kind: "guide" } });
    sendToSheet();
    const name = `${guide.number} ${guide.module} study guide.pdf`.replace(/[^\x20-\x7e]|[\\/:*?"<>|]/g, "");
    return new Response(body, { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "private, no-store" } });
  }));
}
