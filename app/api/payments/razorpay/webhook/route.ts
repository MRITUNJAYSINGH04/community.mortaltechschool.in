/* The backup for step 2: Razorpay itself tells us about payments and refunds. */
import { sendToSheet } from "@/lib/http";
import { afterPurchase } from "@/lib/receipt";
import { isSigned } from "@/lib/session";
import { fulfil, fulfilLink, getOrder, refund } from "@/lib/store";

type Event = {
  event: string;
  payload?: { payment?: { entity?: { id: string; order_id: string; amount: number; currency: string; amount_refunded?: number } } };
};

/** Razorpay calls this even if the buyer closed the tab. An error reply makes Razorpay try again later. */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!isSigned(raw, request.headers.get("x-razorpay-signature"), process.env.RAZORPAY_WEBHOOK_SECRET)) return new Response("Bad signature", { status: 400 });
  const { event, payload } = JSON.parse(raw) as Event;
  const payment = payload?.payment?.entity;
  if (!payment) return new Response("Ignored");

  if (event === "order.paid" || event === "payment.captured") {
    const order = await getOrder(payment.order_id);
    if (!order || order.amount !== payment.amount || order.currency !== payment.currency) return new Response("Not one of our orders");
    if (await (order.slug ? fulfil : fulfilLink)(order.id, payment.id)) await afterPurchase(order, payment.id);
  } else if ((event === "refund.processed" && payment.amount_refunded === payment.amount) || event === "payment.dispute.lost") {
    await refund(payment.order_id, payment.id);
  }
  sendToSheet();
  return new Response("OK");
}
