/* Makes sure a payment is real, for the right order and amount, and collected. Then it opens what was bought. */
import "server-only";
import { query } from "./db.ts";
import { Problem } from "./problem.ts";
import { capture, getPayment, paymentsOf, paymentsReady, RazorpayError, type RazorpayPayment } from "./razorpay.ts";
import { afterPurchase } from "./receipt.ts";
import { fulfil, fulfilLink, getOrder, refund, type PaidOrder } from "./store.ts";

/** Reads a payment from Razorpay itself. This answer, not a signature, decides whether someone paid. */
export async function askRazorpay(paymentId: string): Promise<RazorpayPayment> {
  try {
    return await getPayment(paymentId);
  } catch (error) {
    const status = error instanceof RazorpayError ? error.status : 0;
    if (status === 400 || status === 404) throw new Problem(404, "Razorpay doesn't know this payment.");
    console.error("Razorpay couldn't be asked about a payment:", status, (error as Error).message);
    throw new Problem(502, "Razorpay isn't answering right now.");
  }
}

/** Checks that a payment really paid this order, and collects it if the bank only approved it. */
export async function collect(order: PaidOrder, found: string | RazorpayPayment): Promise<string> {
  let payment = typeof found === "string" ? await askRazorpay(found) : found;
  if (payment.order_id !== order.id || payment.amount !== order.amount || payment.currency !== order.currency) throw new Problem(400, "This payment does not match its order.");
  if (payment.status === "authorized") payment = await capture(payment);
  // These two are final, so the buyer can start again. If the bank changes its mind, Razorpay's message still opens the course.
  if (payment.status === "refunded") throw new Problem(410, "This payment was refunded, so you weren't charged for it.");
  if (payment.status === "failed") throw new Problem(410, "This payment didn't go through.");
  if (payment.status !== "captured") throw new Problem(402, "The bank has not completed this payment yet.");
  return payment.id;
}

/** Opens what a payment bought. True only the first time, so the receipt goes out once. */
export async function open(order: PaidOrder, found: string | RazorpayPayment): Promise<boolean> {
  const paymentId = await collect(order, found);
  return (order.slug ? fulfil : fulfilLink)(order.id, paymentId);
}

/** The attempt that paid an order, if any did. Money that has arrived comes before money the bank has only approved. */
export async function paidAttempt(orderId: string): Promise<RazorpayPayment | undefined> {
  const all = await paymentsOf(orderId);
  return all.find((p) => p.status === "captured") ?? all.find((p) => p.status === "authorized");
}

/**
 * Someone who paid by UPI can lose the page before Razorpay reports back, and then press Pay again. So their last hour's unfinished orders for the same thing are checked first.
 * Returns the order and payment when one of them was paid after all.
 */
export async function paidEarlier(email: string, what: { product?: string; link?: string }, account: string | null = null): Promise<{ order: PaidOrder; payment: RazorpayPayment } | null> {
  const open = await query<{ id: string }>("select id from orders where email = $1 and status = 'created' and amount > 0 and created_at > now() - interval '1 hour' and (product_id = $2::uuid or link_id = $3::uuid) and account is not distinct from $4::uuid order by created_at desc limit 3", [email, what.product ?? null, what.link ?? null, account]);
  const found = await Promise.all(open.map(async ({ id }) => ({ id, payment: await paidAttempt(id).catch(() => undefined) })));
  const paid = found.find((f) => f.payment), order = paid && (await getOrder(paid.id));
  return order ? { order, payment: paid.payment! } : null;
}

/** How long to wait before looking again, in minutes. After the last one we stop. */
const WAITS = [3, 10, 30, 120, 720, 1440, 2880];
/** Orders nobody has told us about: started at least two minutes ago, not paid as far as we know, and due for a look. */
export const UNSURE = `from public.orders o left join public.order_checks c on c.order_id = o.id where o.status = 'created' and o.amount > 0 and o.created_at between now() - interval '30 days' and now() - interval '2 minutes' and coalesce(c.looks, 0) < ${WAITS.length} and coalesce(c.next_at, now()) <= now()`;

/**
 * Asks Razorpay about orders that look unpaid. This opens a course even if the buyer closed the tab and Razorpay's own message never reached us.
 * Each order is claimed first, so two runs at once never look at the same one.
 */
export async function findPaid(): Promise<number> {
  if (!paymentsReady()) return 0;
  const due = await query<{ id: string }>(
    `insert into order_checks as k (order_id, looks, next_at) select o.id, 1, now() + interval '${WAITS[0]} minutes' ${UNSURE} order by o.created_at desc limit 20
     on conflict (order_id) do update set looks = k.looks + 1, next_at = now() + make_interval(mins => (array[${WAITS}])[least(k.looks + 1, ${WAITS.length})]) where k.next_at <= now() returning order_id as id`);
  let opened = 0;
  for (const { id } of due) {
    try {
      const paid = await paidAttempt(id);
      const order = paid && (await getOrder(id));
      if (!paid || order?.status !== "created" || !(await open(order, paid))) continue;
      await afterPurchase(order, paid.id);
      opened++;
    } catch (error) { console.error("An order couldn't be checked with Razorpay:", id, (error as Error).message); }
  }
  return opened;
}

/** Once a day, asks Razorpay about the last month's payments, in case its message about a refund never reached us. */
export async function findRefunds(): Promise<number> {
  if (!paymentsReady()) return 0;
  let closed = 0;
  for (const o of await query<{ id: string; payment: string }>("select id, payment_id as payment from orders where status = 'paid' and payment_id like 'pay\\_%' and paid_at > now() - interval '30 days' order by paid_at desc limit 60")) {
    try { if ((await getPayment(o.payment)).status === "refunded") { await refund(o.id, o.payment); closed++; } }
    catch (error) { console.error("A payment couldn't be checked for a refund:", (error as Error).message); }
  }
  return closed;
}
