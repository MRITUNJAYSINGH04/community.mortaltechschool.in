/* Reads and writes chat messages as a member of a community. */
import { after } from "next/server";
import { z } from "zod";
import { allow } from "@/lib/db";
import { channelOf, mayEnter, readMessages, saveMessage } from "@/lib/groups";
import { answer, getViewer, Problem, read, uuid } from "@/lib/http";
import { getUser } from "@/lib/users";

type Context = { params: Promise<{ channel: string }> };
async function enter({ params }: Context) {
  const id = uuid.safeParse((await params).channel), [channel, viewer] = await Promise.all([id.success ? channelOf(id.data) : null, getViewer()]);
  if (!channel?.published) throw new Problem(404, "This channel isn't open any more.");
  if (!viewer || !(await mayEnter(viewer, channel))) throw new Problem(403, "Sign in to join this community.");
  return { channel, viewer };
}

export const GET = (request: Request, context: Context) =>
  answer(request, async () => {
    const { channel, viewer } = await enter(context);
    return Response.json(await readMessages(channel.id, Math.max(0, Math.floor(Number(new URL(request.url).searchParams.get("after")) || 0)), viewer.email), { headers: { "Cache-Control": "no-store" } });
  });

export const POST = (request: Request, context: Context) =>
  answer(request, async () => {
    const { channel, viewer } = await enter(context);
    const { body } = await read(request, z.object({ body: z.string().trim().min(1, "Write something first.").max(2000, "Messages can be up to 2,000 characters.") }));
    if (channel.locked) throw new Problem(403, "Only the team can write here.");
    if (!(await allow(`chat:${viewer.email}`, 15, 1))) throw new Problem(429, "That's a lot of messages. Wait a minute.");
    const name = (await getUser(viewer.email))?.name.trim() || "Learner";
    after(await saveMessage(channel, { email: viewer.email, name, body, team: false }));
    return Response.json({ ok: true });
  });
