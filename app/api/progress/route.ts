import { z } from "zod";
import { record } from "@/lib/events";
import { answer, Problem, read, requireViewer, uuid } from "@/lib/http";
import { cityOf } from "@/lib/region";
import { getCertificate, issueCertificate, passedCourse, setDone, setVisit } from "@/lib/store";
import { getUser } from "@/lib/users";

/** With `done`, ticks or unticks a lesson. Without it, only remembers which lesson they are on. The lesson that takes someone past the mark also makes their certificate. */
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

    const productId = done ? await passedCourse(viewer, lessonId) : null;
    if (!productId) return Response.json({ ok: true });
    // Without a name on the account there is nothing to print, so the page asks for one.
    const name = (await getUser(viewer.email))?.name.trim() ?? "";
    const issued = /\p{L}.*\p{L}/u.test(name) ? await issueCertificate(viewer, productId, name) : null;
    if (!issued) return Response.json({ ok: true, passed: true });
    const certificate = (await getCertificate(issued.id))!;
    if (issued.isNew) await record("CERTIFICATE_ISSUED", { email: viewer.email, id: issued.id, title: certificate.title, meta: { city: cityOf(request) } });
    return Response.json({ ok: true, passed: true, certificate: { id: certificate.id, path: certificate.path, at: certificate.issued_at } });
  });
