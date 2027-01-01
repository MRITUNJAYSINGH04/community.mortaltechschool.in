/* Talks to Razorpay: make an order, read a payment, collect it, list settlements. */
import "server-only";

export type RazorpayOrder = { id: string; amount: number; currency: string; status: string };
export type RazorpayPayment = { id: string; order_id: string; amount: number; currency: string; status: string };

/** Not a secret: the browser gets it with each order. It can be set under either name. */
export const keyId = () => process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "";
export const paymentsReady = () => Boolean(keyId() && process.env.RAZORPAY_KEY_SECRET);

export class RazorpayError extends Error {}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const reply = await fetch(`https://api.razorpay.com/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Basic ${btoa(`${keyId()}:${process.env.RAZORPAY_KEY_SECRET}`)}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const result = (await reply.json().catch(() => ({}))) as T & { error?: { description?: string } };
  if (!reply.ok) throw new RazorpayError(result.error?.description ?? `Razorpay replied ${reply.status}`);
  return result;
}

export const createOrder = (order: { amount: number; currency: string; receipt: string; notes: Record<string, string> }) => call<RazorpayOrder>("orders", order);
export const getPayment = (id: string) => call<RazorpayPayment>(`payments/${encodeURIComponent(id)}`);

export type Settlement = { id: string; amount: number; status: string; fees: number; tax: number; utr: string | null; created_at: number };
/** Money Razorpay has sent to the bank account, newest first. */
export const listSettlements = async (count = 50) => (await call<{ items: Settlement[] }>(`settlements?count=${count}`)).items;

/** Takes money the bank has approved but not yet moved. If Razorpay did it first, this fails, so look again. */
export const capture = (p: RazorpayPayment) =>
  call<RazorpayPayment>(`payments/${encodeURIComponent(p.id)}/capture`, { amount: p.amount, currency: p.currency }).catch(() => getPayment(p.id));
