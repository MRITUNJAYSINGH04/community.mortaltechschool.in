/* Step 1 of paying on a payment link: makes the Razorpay order. */
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { allow } from "@/lib/db";
import { record } from "@/lib/events";
import { answer, clientIp, email, Problem, read } from "@/lib/http";
import { closedWhy, getPayLink, saveLinkOrder } from "@/lib/pay-links";
import { parsePhone } from "@/lib/phone";
import { toSubunits } from "@/lib/pricing";
import { createOrder, keyId, paymentsReady, RazorpayError } from "@/lib/razorpay";
import { getRegion } from "@/lib/region";

const Body = z.object({ slug: z.string().max(80), name: z.string().trim().min(2, "Enter your name.").max(100), email, phone: z.string().trim().max(30), amount: z.number("Enter an amount.").min(1, "The smallest amount is 1.").max(10_000_000).multipleOf(0.01).optional() });

/** Starts a payment for a payment link. A fixed amount always comes from our own record, never from the browser. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const body = await read(request, Body);
    if (!(await allow(`order:${clientIp(request)}`, 20, 15))) throw new Problem(429, "Too many attempts. Wait a few minutes and try again.");
    const link = await getPayLink(body.slug);
    if (!link) throw new Problem(404, "This payment link doesn't exist any more.");
    const why = closedWhy(link) || (paymentsReady() ? "" : "Payments are closed right now.");
    if (why) throw new Problem(409, `${why} You have not been charged.`);
    const amount = link.amount ?? body.amount, phone = body.phone ? parsePhone(body.phone) : "";
    if (!amount) throw new Problem(400, "Enter an amount.");
    if (phone === null || (link.askPhone && !phone)) throw new Problem(400, "Enter a phone number with its country code.");
    try {
      const order = await createOrder({ amount: toSubunits(amount, link.currency), currency: link.currency, receipt: `pay_${randomUUID().slice(0, 18)}`, notes: { link: link.slug, buyer: body.email } });
      await saveLinkOrder({ id: order.id, linkId: link.id, title: link.title, email: body.email, name: body.name, phone, amount: order.amount, currency: link.currency, country: (await getRegion()).country });
      await record("CHECKOUT_INIT", { email: body.email, id: link.id, title: link.title, meta: { order: order.id, amount, currency: link.currency } });
      return Response.json({ orderId: order.id, amount: order.amount, currency: link.currency, key: keyId(), title: link.title, prefill: { name: body.name, email: body.email, ...(phone && { contact: `+${phone}` }) } });
    } catch (error) {
      if (!(error instanceof RazorpayError)) throw error;
      console.error(`Razorpay refused a ${link.currency} payment link:`, error.message);
      throw new Problem(502, "The payment provider could not start this payment. You have not been charged, so please try again.");
    }
  });
