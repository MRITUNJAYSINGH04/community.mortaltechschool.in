import { z } from "zod";
import { answer, email, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { grant, setRevoked } from "@/lib/store";

/** Changes take effect on the student's next click, because access is checked in the database every time. */
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("people");
    const body = await read(request, z.object({ email, productId: uuid }));
    if (!(await grant(body.email, body.productId))) throw new Problem(404, "That product was not found.");
    return Response.json({ ok: true });
  });

export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("people");
    const body = await read(request, z.object({ id: uuid, revoked: z.boolean() }));
    if (!(await setRevoked(body.id, body.revoked))) throw new Problem(404, "That student was not found.");
    return Response.json({ ok: true });
  });
