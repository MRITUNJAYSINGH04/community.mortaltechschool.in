import { z } from "zod";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { setBlocked } from "@/lib/store";

export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin();
    const { id, blocked } = await read(request, z.object({ id: uuid, blocked: z.boolean() }));
    if (!(await setBlocked(id, blocked))) throw new Problem(404, "That person was not found.");
    return Response.json({ ok: true });
  });
