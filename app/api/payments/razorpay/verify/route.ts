/* Step 2 of buying: the browser says it paid, and this proves it before opening the course. */
import { cookies } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { allow } from "@/lib/db";
import { answer, clientIp, getViewer, Problem, read } from "@/lib/http";
import { keySecret } from "@/lib/razorpay";
import { afterPurchase } from "@/lib/receipt";
import { askRazorpay, open } from "@/lib/settle";
import { accountOf, isSigned, makeStudentToken, STUDENT_COOKIE, studentCookie } from "@/lib/session";
import { getOrder } from "@/lib/store";

const text = z.string().min(1).max(200);
const Body = z.object({ razorpay_payment_id: text, razorpay_order_id: text.optional(), razorpay_signature: text.optional() });

/**
 * Asks Razorpay whether the payment is real, collects it, opens the course and signs the buyer in. Safe to call more than once.
 * The signature never decides whether someone paid. It is made with only one of the account's secrets, so a real payment can carry one we can't check.
 * It only decides whether this browser may be signed in to the order without an account.
 */
export const POST = (request: Request) =>
  answer(request, async () => {
    const body = await read(request, Body), payment = body.razorpay_payment_id;
    const signed = Boolean(body.razorpay_order_id) && isSigned(`${body.razorpay_order_id}|${payment}`, body.razorpay_signature, keySecret());
    if (!signed) {
      if (!(await allow(`verify:${clientIp(request)}`, 40, 15))) throw new Problem(429, "Too many attempts. Wait a few minutes and try again.");
      if (body.razorpay_signature) console.warn("A payment's signature didn't match RAZORPAY_KEY_SECRET, so Razorpay is asked instead:", payment.slice(0, 40));
    }
    const order = await getOrder(body.razorpay_order_id ?? (await askRazorpay(payment)).order_id ?? "");
    if (!order) throw new Problem(404, "We could not find this order.");
    if (order.status === "refunded") throw new Problem(410, "This order was refunded.");

    if (order.status === "created") { if (await open(order, payment)) after(() => afterPurchase(order, payment)); }
    else if (order.paymentId !== payment && !signed) throw new Problem(400, "This payment does not match its order.");
    const { thanks } = order.extra;
    // A payment link opens nothing on the site, so there is no one to sign in.
    if (!order.slug) return Response.json({ paymentId: payment, url: "", thanks });

    // Paying does not prove you own the email you typed, so this session opens this order only.
    const viewer = await getViewer(), url = order.kind === "bundle" ? "/dashboard" : `/learn/${order.slug}`;
    const theirs = viewer?.email === order.email && (!viewer.orderId || viewer.orderId === order.id || (order.account && accountOf(viewer) === order.account));
    if (!theirs && !signed) return Response.json({ paymentId: payment, url: `/login?next=${url}`, thanks });
    if (!theirs) (await cookies()).set(STUDENT_COOKIE, await makeStudentToken({ email: order.email, orderId: order.id }), studentCookie);
    return Response.json({ paymentId: payment, url, thanks });
  });
