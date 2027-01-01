import { randomUUID } from "node:crypto";
import { z } from "zod";
import { isFree } from "@/lib/catalog";
import { allow } from "@/lib/db";
import { record } from "@/lib/events";
import { answer, clientIp, email, Problem, read } from "@/lib/http";
import { isCurrency, priceIn, toSubunits } from "@/lib/pricing";
import { createOrder, keyId, RazorpayError } from "@/lib/razorpay";
import { canSell, getCatalog, getRates, getRegion } from "@/lib/region";
import { saveOrder } from "@/lib/store";

const Body = z.object({
  product: z.string().max(100),
  currency: z.string().refine(isCurrency, "Choose a currency from the list."),
  price: z.number(),
  email,
});

/** Creates the order. The price and the currency are worked out here, from the country the request comes from. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const body = await read(request, Body);
    if (!(await allow(`order:${clientIp(request)}`, 20, 15))) throw new Problem(429, "Too many attempts. Wait a few minutes and try again.");
    const product = (await getCatalog()).find((p) => p.slug === body.product);
    if (!product || !canSell(product) || isFree(product)) throw new Problem(409, "Enrolment for this one is closed right now. You have not been charged.");

    const [region, rates] = await Promise.all([getRegion(), getRates()]);
    const priceOf = (currency: string) => priceIn(product.price, region.tier, currency, rates);
    // Dollars are always allowed, because the checkout offers them when a bank refuses the local currency.
    if (body.currency !== region.currency && body.currency !== "USD") throw new Problem(409, "The price was updated. Check the new one before you pay.", { offer: { currency: region.currency, price: priceOf(region.currency) } });
    if (body.price !== priceOf(body.currency)) throw new Problem(409, "The price was updated. Check the new one before you pay.", { offer: { currency: body.currency, price: priceOf(body.currency) } });

    // If Razorpay will not take this currency, make the order in dollars, then rupees. The buyer confirms the new amount before paying.
    const choices = [...new Set([body.currency, "USD", "INR"])];
    for (const currency of choices) {
      try {
        const order = await createOrder({
          amount: toSubunits(priceOf(currency), currency),
          currency,
          receipt: `mts_${randomUUID().slice(0, 18)}`,
          notes: { product: product.slug, email: body.email },
        });
        await saveOrder({ id: order.id, productId: product.id, title: product.title, email: body.email, amount: order.amount, currency, country: region.country });
        await record("CHECKOUT_INIT", { email: body.email, id: product.id, title: product.title, meta: { order: order.id, amount: priceOf(currency), currency, country: region.country } });
        return Response.json({ orderId: order.id, amount: order.amount, currency, price: priceOf(currency), key: keyId(), title: product.title, switched: currency !== body.currency });
      } catch (error) {
        if (!(error instanceof RazorpayError)) throw error;
        console.error(`Razorpay refused a ${currency} order:`, error.message);
        if (!/currency|international/i.test(error.message)) break;
      }
    }
    throw new Problem(502, "The payment provider could not start this payment. You have not been charged, so please try again.");
  });
