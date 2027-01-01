/* Makes, edits or deletes short links. */
import { z } from "zod";
import { answer, Problem, read, requireAdmin } from "@/lib/http";
import { addShortLink, editShortLink, removeShortLink, ShortLinkShape } from "@/lib/short-links";
import { SITE } from "@/lib/site-url";
import { log } from "@/lib/store";

const from = z.string().max(40);
/** A short link that leads to itself would go round forever. */
function check(url: string, code: string) {
  const to = new URL(url);
  if (code && to.pathname.toLowerCase() === `/${code}` && to.host.replace(/^www\./, "") === new URL(SITE).host.replace(/^www\./, "")) throw new Problem(400, "That link leads back to itself.");
}

export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    const body = await read(request, ShortLinkShape);
    check(body.url, body.code);
    const code = await addShortLink(body);
    if (!code) throw new Problem(409, body.code ? "You already use that word for another link." : "No free number was found. Type your own word.");
    await log(`Made the short link /${code}`, body.url.slice(0, 200));
    return Response.json({ code });
  });

export const PUT = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    const { from: old, ...link } = await read(request, ShortLinkShape.extend({ from }));
    check(link.url, link.code || old);
    if (!(await editShortLink(old, link))) throw new Problem(409, "You already use that word for another link.");
    await log(`Changed the short link /${link.code || old}`, link.url.slice(0, 200));
    return Response.json({ ok: true });
  });

export const DELETE = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    const { from: code } = await read(request, z.object({ from })), gone = await removeShortLink(code);
    if (gone) await log(`Deleted the short link /${code}`, gone.url.slice(0, 200));
    return Response.json({ ok: true });
  });
