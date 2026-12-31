import "server-only";
import { record } from "./events.ts";
import { sendMail, SUPPORT } from "./mail.ts";
import { decimals } from "./pricing.ts";
import { SITE } from "./site-url.ts";
import type { PaidOrder } from "./store.ts";

/** Runs once for each payment, whether the buyer's browser or Razorpay told us first. */
export async function afterPurchase(order: PaidOrder, paymentId: string) {
  await record("PURCHASE_SUCCESS", { email: order.email, id: order.id, title: order.title, meta: { amount: order.amount / 10 ** decimals(order.currency), currency: order.currency, payment: paymentId } });
  await sendReceipt(order, paymentId);
}

const sendReceipt = (order: PaidOrder, paymentId: string) =>
  sendMail(
    order.email,
    `You're enrolled: ${order.title}`,
    `Your payment went through and ${order.title} is open.

Start here: ${SITE}/login
Sign in with this email address (${order.email}) and we'll send you a code.

Order ${order.id}
Payment ${paymentId}

Something wrong? Reply to this email or write to ${SUPPORT}.

Mortal Tech School`,
  );
