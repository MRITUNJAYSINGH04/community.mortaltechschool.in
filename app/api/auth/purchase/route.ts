import { after } from "next/server";
import { z } from "zod";
import { allow } from "@/lib/db";
import { answer, Problem, read, requireViewer } from "@/lib/http";
import { afterPurchase } from "@/lib/receipt";
import { askRazorpay, open } from "@/lib/settle";
import { getOrder } from "@/lib/store";
import { addPurchase } from "@/lib/users";

/** Opens something bought before the account was made. The payment ID from the receipt shows it is theirs. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const viewer = await requireViewer();
    const { payment } = await read(request, z.object({ payment: z.string().trim().regex(/^(pay|order)_[A-Za-z0-9]{10,30}$/, "Payment IDs start with pay_ and are in the email Razorpay sent you.") }));
    if (!(await allow(`claim:${viewer.email}`, 10, 60))) throw new Problem(429, "Too many attempts. Try again in an hour.");
    // A payment we never heard about: ask Razorpay, and open it if it's real and under this email.
    const order = await getOrder(payment.startsWith("pay_") ? (await askRazorpay(payment).catch(() => null))?.order_id ?? "" : "");
    if (order?.status === "created" && order.email === viewer.email && (await open(order, payment))) after(() => afterPurchase(order, payment));
    // Someone whose email is confirmed sees everything under it, so there is nothing to move.
    const theirs = !viewer.orderId && order?.email === viewer.email && (await getOrder(order.id))?.status === "paid";
    if (!theirs && !(await addPurchase(viewer, payment))) throw new Problem(404, "We couldn't find that payment under your email. Check the ID, or write to us and we'll look.");
    return Response.json({ ok: true });
  });
