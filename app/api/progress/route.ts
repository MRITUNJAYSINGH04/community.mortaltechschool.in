import { z } from "zod";
import { record } from "@/lib/events";
import { answer, Problem, read, requireViewer, uuid } from "@/lib/http";
import { cityOf } from "@/lib/region";
import { setDone, setVisit } from "@/lib/store";

/** With `done`, ticks or unticks a lesson. Without it, only remembers which lesson they are on. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const viewer = await requireViewer();
    const { lessonId, done } = await read(request, z.object({ lessonId: uuid, done: z.boolean().optional() }));
    if (done === undefined) {
      if (!(await setVisit(viewer, lessonId))) throw new Problem(403, "This lesson isn't part of your courses.");
      return Response.json({ ok: true });
    }
    const result = await setDone(viewer, lessonId, done);
    if (!result) throw new Problem(403, "This lesson isn't part of your courses.");
    if (done && result.changed) await record("LESSON_COMPLETE", { email: viewer.email, id: lessonId, title: result.title, meta: { city: cityOf(request) } });
    return Response.json({ ok: true });
  });
