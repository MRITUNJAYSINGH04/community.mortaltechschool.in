/* Checks a discount code while someone is buying. Limited, so codes can't be guessed. */
import { z } from "zod";
import { couponFor } from "@/lib/coupons";
import { allow } from "@/lib/db";
import { answer, clientIp, Problem, read } from "@/lib/http";
import { getSellable } from "@/lib/region";

export const POST = (request: Request) =>
  answer(request, async () => {
    const { code, product: slug } = await read(request, z.object({ code: z.string().trim().min(1, "Type the code first.").max(40), product: z.string().max(100) }));
    if (!(await allow(`coupon:${clientIp(request)}`, 20, 15))) throw new Problem(429, "Too many codes tried. Wait a few minutes.");
    const product = await getSellable(slug), found = product && (await couponFor(code, product.id));
    if (!found) throw new Problem(404, "That code doesn't work for this.");
    return Response.json(found);
  });
