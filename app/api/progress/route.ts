import { z } from "zod";
import { record } from "@/lib/events";
import { answer, Problem, read, requireViewer, uuid } from "@/lib/http";
import { setDone } from "@/lib/store";

export const POST = (request: Request) =>
  answer(request, async () => {
    const viewer = await requireViewer();
    const { lessonId, done } = await read(request, z.object({ lessonId: uuid, done: z.boolean() }));
    const result = await setDone(viewer, lessonId, done);
    if (!result) throw new Problem(403, "This lesson isn't part of your courses.");
    if (done && result.changed) await record("LESSON_COMPLETE", { email: viewer.email, id: lessonId, title: result.title });
    return Response.json({ ok: true });
  });
