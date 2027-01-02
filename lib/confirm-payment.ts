/* After paying: asks our server to confirm the payment, and keeps asking for a while before the buyer has to do anything. */
import type { Receipt } from "./razorpay-window";
import { send, type Reply } from "./send";

/** Keeps an unconfirmed payment in this browser, so closing the tab at the wrong moment does not lose the purchase. */
export const pending = {
  read: (slug: string): Receipt | null => { try { return JSON.parse(localStorage.getItem(`mts_pending_${slug}`) ?? "null"); } catch { return null; } },
  save: (slug: string, receipt: Receipt) => { try { localStorage.setItem(`mts_pending_${slug}`, JSON.stringify(receipt)); } catch { /* storage is blocked */ } },
  clear: (slug: string) => { try { localStorage.removeItem(`mts_pending_${slug}`); } catch { /* storage is blocked */ } },
};

/** After the payment window closed: someone who paid by UPI or QR may have done so without the page hearing of it. Looks a few times, quietly. */
export async function paidAfterAll(order: string): Promise<Receipt | null> {
  for (const wait of [800, 5000, 15_000, 40_000]) {
    await new Promise((done) => setTimeout(done, wait));
    const reply = await send<{ payment: string | null }>("/api/payments/razorpay/check", { order });
    if (reply.ok && reply.data.payment) return { razorpay_order_id: order, razorpay_payment_id: reply.data.payment };
  }
  return null;
}

export type Paid = { paymentId: string; url: string; thanks?: { text?: string; link?: string } };

/** These answers won't change by asking again: not this order, unknown, refunded, or asked too often. */
const FINAL = [400, 404, 410, 429];
const WAITS = [1500, 3000, 5000, 8000];

/** A bank can need a few seconds, and a phone can lose its connection while switching back from the UPI app. */
export async function confirmPaid(slug: string, receipt: Receipt): Promise<Reply<Paid>> {
  for (let n = 0; ; n++) {
    const reply = await send<Paid>("/api/payments/razorpay/verify", receipt);
    if (reply.ok || reply.status === 404 || reply.status === 410) pending.clear(slug);
    if (reply.ok || FINAL.includes(reply.status) || n === WAITS.length) return reply;
    await new Promise((done) => setTimeout(done, WAITS[n]));
  }
}
