import { allow } from "@/lib/db";
import { openDriveFile } from "@/lib/drive";
import { answer, Problem, requireViewer, uuid } from "@/lib/http";
import { getFile } from "@/lib/store";

export const maxDuration = 300;

/** Checks enrolment, then passes the file through from Google Drive. The Drive link is never sent. */
export async function GET(request: Request, { params }: { params: Promise<{ resourceId: string }> }) {
  const reply = await answer(request, async () => {
    const viewer = await requireViewer();
    const id = uuid.safeParse((await params).resourceId);
    const file = id.success ? await getFile(viewer, id.data) : undefined;
    if (!file) throw new Problem(403, "This file isn't part of your courses.");
    if (!(await allow(`file:${viewer.email}`, 40, 60))) throw new Problem(429, "That's a lot of downloads this hour. Try again soon.");

    const found = await openDriveFile(file.drive_id);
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
  if (reply.ok || !request.headers.get("accept")?.includes("text/html")) return reply;
  // The student clicked a link, so answer with a readable page instead of JSON.
  const { message } = (await reply.json()) as { message: string };
  return new Response(`<!doctype html><meta name="viewport" content="width=device-width"><title>Download</title><body style="background:#05070a;color:#e8edf2;font:16px/1.6 system-ui;padding:3rem 1.5rem"><p>${message}</p><p><a style="color:#00ff85" href="/my-courses">Back to my courses</a></p>`, {
    status: reply.status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
