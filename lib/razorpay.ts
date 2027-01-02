/* Talks to Razorpay: make an order, read a payment, collect it, list settlements. */
import "server-only";

export type RazorpayOrder = { id: string; amount: number; currency: string; status: string };
export type RazorpayPayment = { id: string; order_id: string; amount: number; currency: string; status: string };

/** A space, a line break or quotes copied along with a key would break every signature, so they are taken off. */
const clean = (value: string | undefined) => (value ?? "").trim().replace(/^(["'])(.*)\1$/, "$2").trim();

/** Not a secret: the browser gets it with each order. It can be set under either name. */
export const keyId = () => clean(process.env.RAZORPAY_KEY_ID) || clean(process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID);
export const keySecret = () => clean(process.env.RAZORPAY_KEY_SECRET);
export const webhookSecret = () => clean(process.env.RAZORPAY_WEBHOOK_SECRET);
export const paymentsReady = () => Boolean(keyId() && keySecret());

export class RazorpayError extends Error {
  readonly status: number;
  constructor(message: string, status = 0) { super(message); this.status = status; }
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const reply = await fetch(`https://api.razorpay.com/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Basic ${btoa(`${keyId()}:${keySecret()}`)}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const result = (await reply.json().catch(() => ({}))) as T & { error?: { description?: string } };
  if (!reply.ok) throw new RazorpayError(result.error?.description ?? `Razorpay replied ${reply.status}`, reply.status);
  return result;
}

export const createOrder = (order: { amount: number; currency: string; receipt: string; notes: Record<string, string> }) => call<RazorpayOrder>("orders", order);
export const getPayment = (id: string) => call<RazorpayPayment>(`payments/${encodeURIComponent(id)}`);

/** Every attempt to pay an order, including the ones that failed. */
export const paymentsOf = async (orderId: string) => (await call<{ items?: RazorpayPayment[] }>(`orders/${encodeURIComponent(orderId)}/payments`)).items ?? [];

export type Settlement = { id: string; amount: number; status: string; fees: number; tax: number; utr: string | null; created_at: number };
/** Money Razorpay has sent to the bank account, newest first. */
export const listSettlements = async (count = 50) => (await call<{ items: Settlement[] }>(`settlements?count=${count}`)).items;

/** Takes money the bank has approved but not yet moved. If Razorpay did it first, this fails, so look again. */
export const capture = (p: RazorpayPayment) =>
  call<RazorpayPayment>(`payments/${encodeURIComponent(p.id)}/capture`, { amount: p.amount, currency: p.currency }).catch(() => getPayment(p.id));
