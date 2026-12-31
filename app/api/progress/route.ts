import { z } from "zod";
import { answer, Problem, read, requireViewer, uuid } from "@/lib/http";
import { setDone } from "@/lib/store";

export const POST = (request: Request) =>
  answer(request, async () => {
    const viewer = await requireViewer();
    const { lessonId, done } = await read(request, z.object({ lessonId: uuid, done: z.boolean() }));
    if (!(await setDone(viewer, lessonId, done))) throw new Problem(403, "This lesson isn't part of your courses.");
    return Response.json({ ok: true });
  });
