/* Makes, corrects or deletes certificates. */
import { z } from "zod";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { HOST } from "@/lib/site-url";
import { dropSetting, saveSetting } from "@/lib/settings";
import { deleteCertificate, issueByAdmin, log, makeCertificate } from "@/lib/store";

const name = z.string().trim().min(2, "Enter the person's full name.").max(80, "That name is too long for the certificate.").regex(/\p{L}.*\p{L}/u, "Enter the person's full name.");
const Body = z.union([
  z.object({ id: uuid, name }),
  z.object({ title: z.string().trim().min(3, "Enter the course name.").max(110, "That course name is too long for the certificate."), day: z.iso.date("Choose a date."), name }),
]);

/** With a title: a certificate for anyone. With an id: one for a student, without waiting for the pass mark. The admin is the one vouching for them. */
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("people");
    const body = await read(request, Body);
    if ("title" in body) return Response.json({ id: await makeCertificate(body.name, body.title, body.day), isNew: true });
    const issued = await issueByAdmin(body.id, body.name);
    if (!issued) throw new Problem(409, "This student needs open access to a course first.");
    return Response.json({ id: issued.id, isNew: issued.isNew });
  });

export const DELETE = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("people");
    const { id } = await read(request, z.object({ id: z.string().min(6).max(30) }));
    if (!(await deleteCertificate(id))) throw new Problem(404, "That certificate was not found.");
    return Response.json({ ok: true });
  });

/** Turns everyone's own address on or off. It only goes on once a made-up name really reaches this site. */
export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("owner");
    const { on } = await read(request, z.object({ on: z.boolean() }));
    if (!on) await dropSetting("subdomains");
    else {
      const reply = await fetch(`https://check-${crypto.randomUUID().slice(0, 8)}.${HOST}/robots.txt`, { signal: AbortSignal.timeout(8000), redirect: "manual", cache: "no-store" }).then((r) => (r.ok ? r.text() : ""), () => "");
      if (!reply.includes("/sitemap.xml")) throw new Problem(409, `Names in front of ${HOST} don't reach this site yet. Finish the two steps below, wait an hour, then try again.`);
      await saveSetting("subdomains", { on: true });
    }
    await log(`Turned people's own certificate addresses ${on ? "on" : "off"}`, HOST);
    return Response.json({ ok: true });
  });
