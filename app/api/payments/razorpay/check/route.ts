/* Asks whether an order was paid after all, for a buyer whose payment window closed before Razorpay reported back. */
import { z } from "zod";
import { allow } from "@/lib/db";
import { answer, clientIp, Problem, read } from "@/lib/http";
import { paidAttempt } from "@/lib/settle";
import { getOrder } from "@/lib/store";

/** Opens nothing by itself: the browser takes the answer to the verify address, which checks everything again. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const { order: id } = await read(request, z.object({ order: z.string().regex(/^order_\w{5,60}$/) }));
    if (!(await allow(`check:${clientIp(request)}`, 60, 15))) throw new Problem(429, "Too many attempts. Wait a few minutes and try again.");
    const order = await getOrder(id);
    if (!order) throw new Problem(404, "We could not find this order.");
    const payment = order.status === "paid" ? order.paymentId : order.status === "created" ? (await paidAttempt(id).catch(() => undefined))?.id : null;
    return Response.json({ payment: payment ?? null });
  });
