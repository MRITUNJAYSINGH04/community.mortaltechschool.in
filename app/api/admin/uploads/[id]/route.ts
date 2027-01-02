import type { ReadableStream } from "node:stream/web";
import { answer, Problem, requireAdmin, uuid } from "@/lib/http";
import { MAX_VIDEO, saveLocal } from "@/lib/storage";

/** Only used on your own computer. The live site sends files straight to Supabase. */
export const PUT = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  answer(request, async () => {
    await requireAdmin("any");
    const id = uuid.parse((await params).id);
    if (!request.body || Number(request.headers.get("content-length")) > MAX_VIDEO || !(await saveLocal(id, request.body as ReadableStream))) throw new Problem(404, "Start the upload again.");
    return Response.json({ ok: true });
  });
