/* Sends rows to the Google Sheet when the admin asks. */
import { z } from "zod";
import { answer, Problem, read, requireAdmin } from "@/lib/http";
import { queueEverything, syncSheet } from "@/lib/sheet";

export const maxDuration = 300;

/** The two buttons on the Settings page: send what is waiting, or send everything again. */
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("owner");
    const { everything } = await read(request, z.object({ everything: z.boolean() }));
    if (everything) await queueEverything();
    const { sent, problem } = await syncSheet();
    if (problem) throw new Problem(502, problem);
    return Response.json({ sent });
  });
