/* Gives, takes away or gives back access to a course, and makes a price for one person. */
import { z } from "zod";
import { answer, email, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { removeOffer, saveOffer } from "@/lib/offers";
import { CURRENCIES } from "@/lib/pricing";
import { isFree } from "@/lib/catalog";
import { grant, listAllProducts, log, setRevoked } from "@/lib/store";

/** Changes take effect on the student's next click, because access is checked in the database every time. */
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("people");
    const body = await read(request, z.object({ email, productId: uuid, offer: z.object({ percent: z.number().int("Use a whole percent.").min(1, "The discount is at least 1%.").max(99, "For 100% off, choose Free.").nullable(), amount: z.number().min(1, "The price is at least 1.").max(10_000_000).multipleOf(0.01).nullable(), currency: z.enum(CURRENCIES as [string, ...string[]]) }).optional() }));
    if (body.offer) {
      if ((body.offer.percent === null) === (body.offer.amount === null)) throw new Problem(400, "Enter a discount or a price.");
      const product = (await listAllProducts()).find((p) => p.id === body.productId);
      if (!product) throw new Problem(404, "That product was not found.");
      if (isFree(product)) throw new Problem(409, "This one is free for everyone. Give it a price first, under Pricing.");
      const id = await saveOffer(body.email, body.productId, body.offer);
      await log(`Made a price for ${body.email}`, `${product.title}, ${body.offer.percent ? `${body.offer.percent}% off` : `${body.offer.amount} ${body.offer.currency}`}`);
      return Response.json({ ok: true, id });
    }
    if (!(await grant(body.email, body.productId))) throw new Problem(404, "That product was not found.");
    return Response.json({ ok: true });
  });

export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("people");
    const body = await read(request, z.object({ id: uuid, revoked: z.boolean() }));
    if (!(await setRevoked(body.id, body.revoked))) throw new Problem(404, "That student was not found.");
    return Response.json({ ok: true });
  });

/** Takes back a price made for one person. */
export const DELETE = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("people");
    const who = await removeOffer((await read(request, z.object({ id: uuid }))).id);
    if (who) await log(`Removed the price for ${who}`, "");
    return Response.json({ ok: true });
  });
