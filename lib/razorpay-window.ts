/* Loads Razorpay's payment window in the browser. */
export type Receipt = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature?: string; buyer?: string | null };
type RazorpayWindow = { open: () => void; on: (event: "payment.failed", handler: (reply: { error?: { description?: string } }) => void) => void };
declare global {
  interface Window { Razorpay?: new (options: Record<string, unknown>) => RazorpayWindow }
}

/** Loads Razorpay's own payment window. False if something blocked it. */
export function loadRazorpay(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => { script.remove(); resolve(false); };
    document.head.append(script);
  });
}
