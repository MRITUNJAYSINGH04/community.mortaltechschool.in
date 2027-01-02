/* The backup for step 2: Razorpay itself tells us about payments and refunds. */
import { allow } from "@/lib/db";
import { clientIp, Problem, sendToSheet } from "@/lib/http";
import { webhookSecret, type RazorpayPayment } from "@/lib/razorpay";
import { afterPurchase } from "@/lib/receipt";
import { isSigned } from "@/lib/session";
import { askRazorpay, open, paidAttempt } from "@/lib/settle";
import { getOrder, refund } from "@/lib/store";

type Event = { event: string; payload?: { payment?: { entity?: RazorpayPayment & { amount_refunded?: number } } } };

/**
 * Razorpay calls this even if the buyer closed the tab. An error reply makes Razorpay try again later.
 * A signed message is trusted. Any other is only a tip, and what really happened is read from Razorpay itself.
 * So a wrong webhook secret can't keep a buyer out, and a made-up message can't let anyone in.
 */
export async function POST(request: Request) {
  const raw = await request.text(), signed = isSigned(raw, request.headers.get("x-razorpay-signature"), webhookSecret());
  let message: Event | null = null;
  try { message = JSON.parse(raw) as Event; } catch { /* not from Razorpay */ }
  const told = message?.payload?.payment?.entity, id = told?.id;
  if (!signed) {
    if (!/^pay_\w{5,60}$/.test(String(id)) || !(await allow(`hook:${clientIp(request)}`, 120, 15))) return new Response("Bad signature", { status: 400 });
    console.warn("A message's signature didn't match RAZORPAY_WEBHOOK_SECRET, so Razorpay is asked instead.");
  }
  if (!message || !told || !id) return new Response("Ignored");

  try {
    const { event } = message, payment = signed ? { ...told, ...(["order.paid", "payment.captured"].includes(event) && { status: "captured" }) } : await askRazorpay(id);
    const order = payment.order_id ? await getOrder(payment.order_id) : undefined;
    if (!order && payment.status === "captured") console.error("A payment arrived for an order this site doesn't know:", id);
    if (payment.status === "refunded" || (signed && ((event === "refund.processed" && told.amount_refunded === told.amount) || event === "payment.dispute.lost"))) {
      // A buyer can have two attempts on one order. Giving back the first must not close what the second one paid for.
      const other = order?.status === "created" ? await paidAttempt(order.id).catch(() => undefined) : undefined;
      if (!other || other.id === id) await refund(payment.order_id, id);
      else if (await open(order!, other)) await afterPurchase(order!, other.id);
    }
    else if (order?.status === "created" && ["captured", "authorized"].includes(payment.status) && (await open(order, payment))) await afterPurchase(order, id);
  } catch (error) {
    if (!(error instanceof Problem)) throw error;
    // Razorpay can't be reached, or is still collecting: an error reply brings the message back later.
    if (error.status === 502) return new Response("Try again later", { status: 503 });
    return signed ? new Response("Not one of our orders") : new Response("Bad signature", { status: 400 });
  }
  sendToSheet();
  return new Response("OK");
}
