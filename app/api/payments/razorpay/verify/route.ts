import { cookies } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { answer, getViewer, Problem, read } from "@/lib/http";
import { capture, getPayment } from "@/lib/razorpay";
import { afterPurchase } from "@/lib/receipt";
import { accountOf, isSigned, makeStudentToken, STUDENT_COOKIE, studentCookie } from "@/lib/session";
import { fulfil, getOrder } from "@/lib/store";

const text = z.string().min(1).max(200);
const Body = z.object({ razorpay_order_id: text, razorpay_payment_id: text, razorpay_signature: text });

/** Proves the payment is real, collects it, opens the course and signs the buyer in. Safe to call more than once. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const body = await read(request, Body);
    if (!isSigned(`${body.razorpay_order_id}|${body.razorpay_payment_id}`, body.razorpay_signature, process.env.RAZORPAY_KEY_SECRET)) throw new Problem(400, "We could not confirm this payment.");
    const order = await getOrder(body.razorpay_order_id);
    if (!order) throw new Problem(404, "We could not find this order.");
    if (order.status === "refunded") throw new Problem(410, "This order was refunded.");

    if (order.status === "created") {
      let payment = await getPayment(body.razorpay_payment_id);
      if (payment.order_id !== order.id || payment.amount !== order.amount || payment.currency !== order.currency) throw new Problem(400, "This payment does not match its order.");
      if (payment.status === "authorized") payment = await capture(payment);
      if (payment.status !== "captured") throw new Problem(402, "The bank has not completed this payment yet.");
      if (await fulfil(order.id, payment.id)) after(() => afterPurchase(order, payment.id));
    }

    // Paying does not prove you own the email you typed, so this session opens this order only.
    const viewer = await getViewer();
    if (!(viewer?.email === order.email && (!viewer.orderId || (order.account && accountOf(viewer) === order.account)))) (await cookies()).set(STUDENT_COOKIE, await makeStudentToken({ email: order.email, orderId: order.id }), studentCookie);
    return Response.json({ paymentId: body.razorpay_payment_id, url: order.kind === "bundle" ? "/dashboard" : `/learn/${order.slug}` });
  });
