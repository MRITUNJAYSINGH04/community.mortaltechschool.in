/* Reads, writes and hides chat messages in the communities. */
import { after } from "next/server";
import { z } from "zod";
import { channelOf, hideMessage, readMessages, saveMessage } from "@/lib/groups";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { log } from "@/lib/store";

export const GET = (request: Request) =>
  answer(request, async () => {
    const admin = await requireAdmin("people"), asked = new URL(request.url).searchParams;
    return Response.json(await readMessages(uuid.parse(asked.get("channel")), Math.max(0, Math.floor(Number(asked.get("after")) || 0)), admin.email, true), { headers: { "Cache-Control": "no-store" } });
  });

/** Writes as the school, in one channel or many at once. Linked Telegram groups get it too. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const admin = await requireAdmin("people");
    const { channels, body } = await read(request, z.object({ channels: z.array(uuid).min(1, "Choose at least one channel.").max(50), body: z.string().trim().min(1, "Write something first.").max(4000) }));
    const found = (await Promise.all(channels.map(channelOf))).filter((c) => c !== null);
    if (!found.length) throw new Problem(404, "Those channels were deleted.");
    const sends = await Promise.all(found.map((c) => saveMessage(c, { email: admin.email, name: admin.name || "Mortal Tech School", body, team: true })));
    after(async () => { for (const send of sends) await send(); });
    if (found.length > 1) await log(`Sent a message to ${found.length} channels`, "");
    return Response.json({ ok: true });
  });

export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("people");
    const { id, hidden } = await read(request, z.object({ id: z.number().int().min(1), hidden: z.boolean() }));
    await hideMessage(id, hidden);
    return Response.json({ ok: true });
  });
