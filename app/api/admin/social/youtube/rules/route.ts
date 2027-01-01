/* Saves, switches or deletes a YouTube auto reply. */
import { after } from "next/server";
import { z } from "zod";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { log } from "@/lib/store";
import { clockRuns, runDue, startClock } from "@/lib/worker";
import { removeYtRule, saveYtRule, setYtRule } from "@/lib/youtube";

export const maxDuration = 300;

const Body = z.object({
  id: uuid.nullable(), name: z.string().trim().min(1, "Give it a name.").max(100), accounts: z.array(uuid).max(50), videos: z.array(z.string().regex(/^[\w-]{5,20}$/)).max(50),
  words: z.array(z.string().trim().min(1).max(60)).max(30), replies: z.array(z.string().trim().min(1).max(1000, "A reply can be up to 1,000 characters.")).min(1, "Write at least one reply.").max(10),
});

/** The clock is started again, so one that was set up before there were YouTube replies knows about them too. */
const go = () => after(async () => { if (await clockRuns()) await startClock(); await runDue(30); });

export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    const body = await read(request, Body);
    if (!(await saveYtRule(body))) throw new Problem(404, "That auto reply was deleted.");
    await log(`Saved the YouTube auto reply "${body.name}"`, "");
    go();
    return Response.json({ ok: true });
  });
export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    const { id, active } = await read(request, z.object({ id: uuid, active: z.boolean() }));
    if (!(await setYtRule(id, active))) throw new Problem(404, "That auto reply was deleted.");
    await log(`${active ? "Turned on" : "Turned off"} a YouTube auto reply`, "");
    if (active) go();
    return Response.json({ ok: true });
  });
export const DELETE = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    await removeYtRule((await read(request, z.object({ id: uuid }))).id);
    await log("Deleted a YouTube auto reply", "");
    return Response.json({ ok: true });
  });
