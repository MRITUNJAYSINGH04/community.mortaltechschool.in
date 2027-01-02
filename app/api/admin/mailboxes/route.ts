/* Connects or removes a mailbox, and picks the one that sends for the site. */
import { z } from "zod";
import { answer, email, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { connectMailbox, guardMailbox, MAIL_HOSTS, MailProblem, removeMailbox, setSender } from "@/lib/mailbox";
import { log } from "@/lib/store";

export const maxDuration = 60;

const host = z.string().trim().toLowerCase().regex(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/, "Enter the server's name, like imap.example.com.").refine((h) => !/^[\d.]+$/.test(h) && !/\.(local|internal|localhost)$/.test(h), "Enter the server's public name.");
const test = z.string().regex(/^localhost:\d+$/).refine(() => !process.env.VERCEL);
const Body = z.object({ kind: z.string().refine((k): k is keyof typeof MAIL_HOSTS => Object.hasOwn(MAIL_HOSTS, k)), address: email, password: z.string().min(1, "Enter the password.").max(500), imap: z.string().optional(), smtp: z.string().optional(), port: z.union([z.literal(465), z.literal(587)]).optional() });

export const POST = (request: Request) =>
  answer(request, async () => {
    const { owner } = await requireAdmin("inbox");
    const body = await read(request, Body), known = MAIL_HOSTS[body.kind as keyof typeof MAIL_HOSTS], either = z.union([test, host], "Enter the server's name, like imap.example.com.");
    const servers = body.kind === "other" ? z.object({ imap: either, smtp: either }).safeParse(body) : { success: true as const, data: known };
    if (!servers.success) throw new Problem(422, "Enter both server names, like imap.example.com and smtp.example.com.");
    // Google shows app passwords in groups of four with spaces, which aren't part of it.
    const password = body.kind === "gmail" ? body.password.replace(/\s/g, "") : body.password;
    await connectMailbox(body.address, password, { imap: servers.data.imap, smtp: servers.data.smtp, port: body.port ?? 465 }, owner).catch((error: Error) => { throw error instanceof MailProblem ? new Problem(422, error.message) : error; });
    await log(`Connected the mailbox ${body.address}`, "");
    return Response.json({ ok: true });
  });
export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("owner");
    await setSender((await read(request, z.object({ id: uuid }))).id);
    await log("Chose the mailbox that sends for the site", "");
    return Response.json({ ok: true });
  });
export const DELETE = (request: Request) =>
  answer(request, async () => {
    const { owner } = await requireAdmin("inbox"), { id } = await read(request, z.object({ id: uuid }));
    await guardMailbox(id, owner).catch((error: Error) => { throw error instanceof MailProblem ? new Problem(403, error.message) : error; });
    const row = await removeMailbox(id);
    if (row) await log(`Disconnected the mailbox ${row.address}`, "");
    return Response.json({ ok: true });
  });
