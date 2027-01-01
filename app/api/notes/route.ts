/* Saves a student's note on a lesson. */
import { z } from "zod";
import { allow } from "@/lib/db";
import { answer, Problem, read, requireViewer, uuid } from "@/lib/http";
import { saveNote } from "@/lib/store";

const Body = z.object({ lessonId: uuid, body: z.string().max(10_000, "Notes can be up to 10,000 characters.") });

export const POST = (request: Request) =>
  answer(request, async () => {
    const viewer = await requireViewer();
    const { lessonId, body } = await read(request, Body);
    if (!(await allow(`note:${viewer.email}`, 900, 60))) throw new Problem(429, "Your notes are saving too often. Wait a minute and keep typing.");
    if (!(await saveNote(viewer, lessonId, body))) throw new Problem(403, viewer.orderId ? "You already have a note here. Sign in the way you did when you wrote it." : "This lesson isn't part of your courses.");
    return Response.json({ ok: true });
  });
