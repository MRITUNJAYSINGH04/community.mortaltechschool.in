/* Saves, switches or deletes payment links. */
import { z } from "zod";
import { answer, email, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { removePayLink, savePayLink, setPayLink } from "@/lib/pay-links";
import { CURRENCIES } from "@/lib/pricing";
import { log } from "@/lib/store";

const https = z.string().trim().max(1000).refine((v) => !v || (v.startsWith("https://") && URL.canParse(v)), "Links have to start with https://.");
const Body = z.object({
  id: uuid.nullable(), title: z.string().trim().min(2, "Say what the payment is for.").max(150), about: z.string().trim().max(3000),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "The link can only have small letters, numbers and dashes.").max(80),
  amount: z.number().min(1, "The smallest amount is 1.").max(10_000_000).multipleOf(0.01, "Use at most two decimal places.").nullable(), currency: z.enum(CURRENCIES as [string, ...string[]]),
  payer: z.object({ name: z.string().trim().max(100).optional(), email: email.or(z.literal("")).optional(), phone: z.string().trim().max(30).optional() }),
  askPhone: z.boolean(), maxUses: z.number().int().min(1).max(1_000_000).nullable(), expiresAt: z.iso.datetime({ offset: true }).nullable(),
  thanks: z.object({ text: z.string().trim().max(1000).optional(), link: https.optional() }),
});

export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("sales");
    const body = await read(request, Body);
    if (!(await savePayLink(body))) throw new Problem(409, "Another payment link already uses that address.");
    await log(`Saved the payment link ${body.title}`, body.slug);
    return Response.json({ ok: true, slug: body.slug });
  });
export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("sales");
    const body = await read(request, z.object({ id: uuid, active: z.boolean() }));
    await setPayLink(body.id, body.active);
    await log(`Turned a payment link ${body.active ? "on" : "off"}`, body.id);
    return Response.json({ ok: true });
  });
export const DELETE = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("sales");
    const gone = await removePayLink((await read(request, z.object({ id: uuid }))).id);
    if (gone) await log(`Deleted the payment link ${gone.title}`, "");
    return Response.json({ ok: true });
  });
