/* What happens once after each payment: the log and the receipt. */
import "server-only";
import { record } from "./events.ts";
import { sendMail, SUPPORT } from "./mail.ts";
import { decimals, format } from "./pricing.ts";
import { SITE } from "./site-url.ts";
import type { PaidOrder } from "./store.ts";

/** Runs once for each payment, whether the buyer's browser or Razorpay told us first. */
export async function afterPurchase(order: PaidOrder, paymentId: string) {
  await record("PURCHASE_SUCCESS", { email: order.email, id: order.id, title: order.title, meta: { amount: order.amount / 10 ** decimals(order.currency), currency: order.currency, payment: paymentId } });
  await sendReceipt(order, paymentId);
}

const sendReceipt = (order: PaidOrder, paymentId: string) => {
  const end = `Order ${order.id}
Payment ${paymentId}

Something wrong? Reply to this email or write to ${SUPPORT}.

Mortal Tech School`;
  const { email, thanks } = order.extra, own = [email?.text, thanks?.text, thanks?.link].filter(Boolean).join("\n\n");
  if (!order.slug) return sendMail(order.email, `Payment received: ${order.title}`, `Thank you. We received your payment of ${format(order.amount / 10 ** decimals(order.currency), order.currency)} for ${order.title}.${own && `\n\n${own}`}\n\n${end}`, `Receipt: ${order.title}`);
  return sendMail(
    order.email,
    email?.subject || `You're enrolled: ${order.title}`,
    `${own && `${own}\n\n`}Your payment went through and ${order.title} is open.

Start here: ${SITE}/login?new=1
Create an account with this email address (${order.email}), or sign in if you have one. If it isn't in your account yet, add it there with the payment ID below.

${end}`,
    `Receipt: ${order.title}`,
  );
};
