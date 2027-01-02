/* Step 1 of buying: works out the price on the server and makes the Razorpay order. */
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { isFree } from "@/lib/catalog";
import { allow } from "@/lib/db";
import { record } from "@/lib/events";
import { couponFor } from "@/lib/coupons";
import { answer, clientIp, email, getViewer, Problem, read } from "@/lib/http";
import { isPhoneEmail, contact, parsePhone } from "@/lib/phone";
import { accountOf, hasAccount } from "@/lib/session";
import { offersFor } from "@/lib/offers";
import { convert, isCurrency, lessPercent, offerPrice, plus, priceIn, toSubunits } from "@/lib/pricing";
import { createOrder, keyId, RazorpayError } from "@/lib/razorpay";
import { bumpOf, canSell, getRates, getRegion, getSellable } from "@/lib/region";
import { paidEarlier } from "@/lib/settle";
import { hasProduct, saveOrder } from "@/lib/store";
import { getUser } from "@/lib/users";

const Body = z.object({
  product: z.string().max(100),
  currency: z.string().refine(isCurrency, "Choose a currency from the list."),
  /** Everything together, as the buyer saw it. */
  price: z.number(),
  /** What they chose to pay, where the buyer decides. */
  chosen: z.number().positive().max(10_000_000).optional(),
  bump: z.boolean().optional(),
  answers: z.array(z.string().trim().max(500)).max(10).optional(),
  email: email.optional(),
  coupon: z.string().max(40).optional(),
  source: z.string().max(60).regex(/^[\w.:-]*$/).optional(),
});

/** Creates the order. The price and the currency are worked out here, from the country the request comes from. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const body = await read(request, Body);
    if (!(await allow(`order:${clientIp(request)}`, 20, 15))) throw new Problem(429, "Too many attempts. Wait a few minutes and try again.");
    const product = await getSellable(body.product);
    if (!product || !canSell(product) || isFree(product)) throw new Problem(409, "Enrolment for this one is closed right now. You have not been charged.");

    // Someone who is signed in buys for their own account. Anyone else types the email the purchase should go to.
    const viewer = await getViewer(), signedIn = hasAccount(viewer) && (!body.email || body.email === viewer.email) ? viewer : null;
    const buyer = signedIn?.email ?? body.email;
    if (!buyer) throw new Problem(401, "Sign in first, so this goes into your account.");
    const had = signedIn && (await hasProduct(signedIn, product.id));
    if (had) throw new Problem(409, had.theirs ? "You already have this. It's under My learning." : "This was already bought with your email. Add it under My learning with the payment ID from your receipt.");

    if ((await getUser(buyer))?.status === "blocked") throw new Problem(403, "This account is closed. Write to us if you think that's a mistake. You have not been charged.");
    const earlier = signedIn && (await paidEarlier(buyer, { product: product.id }, accountOf(signedIn)));
    if (earlier) throw new Problem(409, "You already paid for this a moment ago.", { paid: { razorpay_order_id: earlier.order.id, razorpay_payment_id: earlier.payment.id } });

    const coupon = body.coupon ? await couponFor(body.coupon, product.id, buyer) : null;
    if (body.coupon && !coupon) throw new Problem(409, "That code doesn't work any more. Take it off and try again.");

    const questions = product.page.questions ?? [], answers = questions.map((q, i) => ({ q: q.label, a: body.answers?.[i] ?? "" }));
    const missing = questions.findIndex((q, i) => (q.required && !answers[i]!.a) || (q.kind === "phone" && answers[i]!.a && !parsePhone(answers[i]!.a)));
    if (missing >= 0) throw new Problem(400, questions[missing]!.kind === "phone" ? "Enter a phone number with its country code." : `Please answer: ${questions[missing]!.label}`);

    const [region, rates, offers, extra] = await Promise.all([getRegion(), getRates(), offersFor(signedIn?.email), body.bump ? bumpOf(product) : null]);
    if (body.bump && !extra) throw new Problem(409, "The add-on isn't available any more. Reload the page and try again.");
    if (extra && signedIn && (await hasProduct(signedIn, extra.id))) throw new Problem(409, "You already have the add-on. Untick it and try again.");
    const offer = offers[product.id];
    const mainPrice = (currency: string) => {
      const usual = priceIn(product.price, region, currency, rates), price = offer ? offerPrice(offer, usual, currency, rates) : coupon ? lessPercent(usual, coupon.percent, currency) : usual;
      return product.page.anyPrice && body.chosen ? Math.max(price, convert(body.chosen, body.currency, currency, rates)) : price;
    };
    const extraPrice = (currency: string) => { const usual = priceIn(extra!.price, region, currency, rates), own = offers[extra!.id]; return own ? offerPrice(own, usual, currency, rates) : usual; };
    const priceOf = (currency: string) => (extra ? plus(mainPrice(currency), lessPercent(extraPrice(currency), product.page.bump!.percent, currency)) : mainPrice(currency));
    // Dollars are always allowed, because the checkout offers them when a bank refuses the local currency.
    if (body.currency !== region.currency && body.currency !== "USD") throw new Problem(409, "The price was updated. Check the new one before you pay.", { offer: { currency: region.currency, price: priceOf(region.currency) } });
    if (body.price !== priceOf(body.currency)) throw new Problem(409, "The price was updated. Check the new one before you pay.", { offer: { currency: body.currency, price: priceOf(body.currency) } });

    // If Razorpay will not take this currency, make the order in dollars, then rupees. The buyer confirms the new amount before paying.
    const title = extra ? `${product.title} + ${extra.title}` : product.title;
    const choices = [...new Set([body.currency, "USD", "INR"])];
    for (const currency of choices) {
      try {
        const order = await createOrder({
          amount: toSubunits(priceOf(currency), currency),
          currency,
          receipt: `mts_${randomUUID().slice(0, 18)}`,
          notes: { product: product.slug, buyer: contact(buyer) },
        });
        await saveOrder({ id: order.id, productId: product.id, title, bumpId: extra?.id, answers, phone: answers[questions.findIndex((q) => q.kind === "phone")]?.a, email: buyer, amount: order.amount, currency, country: region.country, account: accountOf(signedIn), coupon: offer ? null : coupon?.code, source: body.source });
        await record("CHECKOUT_INIT", { email: buyer, id: product.id, title, meta: { order: order.id, amount: priceOf(currency), currency, country: region.country } });
        return Response.json({ orderId: order.id, amount: order.amount, currency, price: priceOf(currency), key: keyId(), title, switched: currency !== body.currency, prefill: isPhoneEmail(buyer) ? { contact: contact(buyer) } : { email: buyer } });
      } catch (error) {
        if (!(error instanceof RazorpayError)) throw error;
        console.error(`Razorpay refused a ${currency} order:`, error.message);
        if (!/currency|international/i.test(error.message)) break;
      }
    }
    throw new Problem(502, "The payment provider could not start this payment. You have not been charged, so please try again.");
  });
