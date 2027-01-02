/* Downloads a file attached to an email. */
import { z } from "zod";
import { answer, Problem, requireAdmin, uuid } from "@/lib/http";
import { guardMailbox, MailProblem, readAttachment } from "@/lib/mailbox";

export const maxDuration = 60;
const Asked = z.object({ id: uuid, folder: z.string().max(300), uid: z.coerce.number().int().min(1), n: z.coerce.number().int().min(0).max(100) });

/** Always a download, and never opened as a page, because anyone can send an attachment. */
export const GET = (request: Request) =>
  answer(request, async () => {
    const { owner } = await requireAdmin("inbox");
    const asked = Asked.parse(Object.fromEntries(new URL(request.url).searchParams));
    const file = await guardMailbox(asked.id, owner).then(() => readAttachment(asked.id, asked.folder, asked.uid, asked.n)).catch((error: Error) => { throw error instanceof MailProblem ? new Problem(422, error.message) : error; });
    if (!file) throw new Problem(404, "That file isn't there.");
    return new Response(new Uint8Array(file.content), { headers: { "Content-Type": "application/octet-stream", "X-Content-Type-Options": "nosniff", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.filename ?? "file")}`, "Cache-Control": "private, no-store" } });
  });
