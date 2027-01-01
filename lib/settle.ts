/* Makes sure a payment is real, for the right order and amount, and collected. */
import "server-only";
import { Problem } from "./http.ts";
import { capture, getPayment } from "./razorpay.ts";
import type { PaidOrder } from "./store.ts";

/** Asks Razorpay whether this payment really paid this order, and collects it if the bank only approved it. */
export async function collect(order: PaidOrder, paymentId: string): Promise<string> {
  let payment = await getPayment(paymentId);
  if (payment.order_id !== order.id || payment.amount !== order.amount || payment.currency !== order.currency) throw new Problem(400, "This payment does not match its order.");
  if (payment.status === "authorized") payment = await capture(payment);
  if (payment.status !== "captured") throw new Problem(402, "The bank has not completed this payment yet.");
  return payment.id;
}
