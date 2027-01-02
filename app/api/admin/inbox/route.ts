/* Lists, opens, marks and sends email through a connected mailbox. */
import { z } from "zod";
import { answer, email, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { guardMailbox, MailProblem, markLetter, readInbox, readLetter, sendFrom } from "@/lib/mailbox";
import { log } from "@/lib/store";

export const maxDuration = 60;

const id = uuid, folder = z.string().max(300).default("INBOX"), uid = z.number().int().min(1);
const Body = z.discriminatedUnion("act", [
  z.object({ act: z.literal("list"), id, folder, search: z.string().trim().max(200).default("") }),
  z.object({ act: z.literal("open"), id, folder, uid }),
  z.object({ act: z.literal("mark"), id, folder, uid, as: z.enum(["unread", "trash"]) }),
  z.object({ act: z.literal("send"), id, to: email, subject: z.string().trim().max(300).regex(/^[^\r\n]*$/), text: z.string().trim().min(1, "Write a message first.").max(50_000), inReplyTo: z.string().max(500).regex(/^[^\r\n]*$/).optional(), references: z.array(z.string().max(500).regex(/^[^\r\n]*$/)).max(50).optional() }),
]);

export const POST = (request: Request) =>
  answer(request, async () => {
    const { owner } = await requireAdmin("inbox");
    const body = await read(request, Body);
    try {
      await guardMailbox(body.id, owner);
      if (body.act === "list") return Response.json(await readInbox(body.id, body.folder, body.search));
      if (body.act === "open") return Response.json(await readLetter(body.id, body.folder, body.uid));
      if (body.act === "mark") { await markLetter(body.id, body.folder, body.uid, body.as); return Response.json({ ok: true }); }
      await sendFrom(body.id, { to: body.to, subject: body.subject || "(no subject)", text: body.text, ...(body.inReplyTo && { inReplyTo: body.inReplyTo, references: [...(body.references ?? []), body.inReplyTo] }) });
      await log(`Sent an email to ${body.to}`, "");
      return Response.json({ ok: true });
    } catch (error) {
      throw error instanceof MailProblem ? new Problem(422, error.message) : error;
    }
  });
