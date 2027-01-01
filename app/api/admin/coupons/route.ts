/* Makes, switches or deletes discount codes. */
import { z } from "zod";
import { removeCoupon, saveCoupon, setCoupon } from "@/lib/coupons";
import { answer, Problem, read, requireAdmin } from "@/lib/http";
import { log } from "@/lib/store";

const code = z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, "Codes are 3 to 30 letters and numbers, without spaces.");
const Body = z.object({ code, percent: z.number("Enter a discount.").int("Use a whole percent.").min(1, "The discount is at least 1%.").max(95, "The discount can be up to 95%."), productId: z.uuid().nullable(), maxUses: z.number().int().min(1).max(1_000_000).nullable(), expiresAt: z.iso.datetime({ offset: true }).nullable() });

export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("sales");
    const body = await read(request, Body);
    if (!(await saveCoupon(body)).length) throw new Problem(409, "You already have a code with that name.");
    await log(`Made the code ${body.code}`, `${body.percent}%`);
    return Response.json({ ok: true });
  });

export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("sales");
    const body = await read(request, z.object({ code, active: z.boolean() }));
    await setCoupon(body.code, body.active);
    await log(`${body.active ? "Turned on" : "Turned off"} the code ${body.code}`, "");
    return Response.json({ ok: true });
  });

export const DELETE = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("sales");
    const body = await read(request, z.object({ code }));
    await removeCoupon(body.code);
    await log(`Deleted the code ${body.code}`, "");
    return Response.json({ ok: true });
  });
