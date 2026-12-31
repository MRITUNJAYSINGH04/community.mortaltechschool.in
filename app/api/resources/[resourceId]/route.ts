import { allow } from "@/lib/db";
import { openDriveFile } from "@/lib/drive";
import { record } from "@/lib/events";
import { answer, Problem, requireViewer, sendToSheet, uuid } from "@/lib/http";
import { page } from "@/lib/message-page";
import { getFile } from "@/lib/store";

export const maxDuration = 300;

/** Checks enrolment, then passes the file through from Google Drive, whose link is never sent. Links to other sites are opened from here instead. */
export async function GET(request: Request, { params }: { params: Promise<{ resourceId: string }> }) {
  const reply = await answer(request, async () => {
    const viewer = await requireViewer();
    const id = uuid.safeParse((await params).resourceId);
    const file = id.success ? await getFile(viewer, id.data) : undefined;
    if (!file) throw new Problem(403, "This file isn't part of your courses.");
    if (!(await allow(`file:${viewer.email}`, 40, 60))) throw new Problem(429, "That's a lot of downloads this hour. Try again soon.");

    await record("PRODUCT_DOWNLOAD", { email: viewer.email, id: id.data!, title: file.title, meta: { product: file.product, kind: file.url ? "link" : "file" } });
    sendToSheet();
    if (file.url) return new Response(null, { status: 302, headers: { Location: file.url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
    const found = await openDriveFile(file.drive_id!);
    if (!found) {
      console.error(`Drive file for "${file.title}" could not be opened. Check its sharing settings.`);
      throw new Problem(502, "We couldn't open this file. Email us and we'll fix it.");
    }
    const ending = found.name?.match(/\.[a-z0-9]{1,8}$/i)?.[0] ?? (found.type.startsWith("application/pdf") ? ".pdf" : "");
    const name = file.title.replace(/[\\/:*?"<>|\x00-\x1f]+/g, " ").trim() + (file.title.toLowerCase().endsWith(ending.toLowerCase()) ? "" : ending);
    const headers = new Headers({
      "Content-Type": found.type,
      "Content-Disposition": `attachment; filename="${name.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "private, no-store",
    });
    if (found.size) headers.set("Content-Length", found.size);
    return new Response(found.body, { headers });
  });
  return page(request, reply);
}
