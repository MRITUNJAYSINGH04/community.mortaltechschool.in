"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isFree, isPreorder, type Product } from "@/lib/catalog";
import { format, lessPercent } from "@/lib/pricing";
import { trafficSource } from "@/lib/source";
import { send } from "@/lib/send";
import { Dialog } from "./dialog";
import { LeadForm } from "./lead-form";
import { usePricing } from "./pricing-context";

const SUPPORT = "mortaltechschool@gmail.com";

type Receipt = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type Offer = { currency: string; price: number };
type Order = Offer & { orderId: string; amount: number; key: string; title: string; switched: boolean; prefill: { email?: string; contact?: string } };
type View =
  | { step: "form"; message?: string; offer?: Offer }
  | { step: "busy"; message: string }
  | { step: "switched"; order: Order; from: string }
  | { step: "paid"; paymentId: string; url: string }
  | { step: "unconfirmed"; receipt: Receipt; message: string };

type RazorpayWindow = { open: () => void; on: (event: "payment.failed", handler: (reply: { error?: { description?: string } }) => void) => void };
declare global {
  interface Window { Razorpay?: new (options: Record<string, unknown>) => RazorpayWindow }
}

function loadRazorpay(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => { script.remove(); resolve(false); };
    document.head.append(script);
  });
}

/** Keeps an unconfirmed payment in this browser, so closing the tab at the wrong moment does not lose the purchase. */
const pending = {
  read: (slug: string): Receipt | null => { try { return JSON.parse(localStorage.getItem(`mts_pending_${slug}`) ?? "null"); } catch { return null; } },
  save: (slug: string, receipt: Receipt) => { try { localStorage.setItem(`mts_pending_${slug}`, JSON.stringify(receipt)); } catch { /* storage is blocked */ } },
  clear: (slug: string) => { try { localStorage.removeItem(`mts_pending_${slug}`); } catch { /* storage is blocked */ } },
};

export function EnrolButton({ product, className = "", label }: { product: Product; className?: string; label?: string }) {
  const { currency, price, region, onSale, me } = usePricing();
  const [coupon, setCoupon] = useState<{ code: string; percent: number } | null>(null);
  const preorder = isPreorder(product);
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<View>({ step: "form" });
  const [email, setEmail] = useState("");
  const [claiming, setClaiming] = useState(false);
  const [problem, setProblem] = useState("");
  const router = useRouter();
  const path = usePathname();
  const selling = onSale.includes(product.slug);
  const free = isFree(product);
  const cost = (code: string) => (coupon ? lessPercent(price(product, code), coupon.percent, code) : price(product, code));
  const offer: Offer = (view.step === "form" && view.offer) || { currency, price: cost(currency) };

  function open() {
    const receipt = pending.read(product.slug);
    if (receipt) void confirmPayment(receipt);
    else setView({ step: "form" });
    dialog.current?.showModal();
  }

  /** Free things open in one click. Someone who isn't signed in comes back here afterwards. */
  async function claim() {
    setClaiming(true);
    setProblem("");
    const reply = await send<{ url: string }>("/api/enrol", { product: product.slug });
    if (reply.ok) return router.push(reply.data.url);
    if (reply.status === 401) return router.push(`/login?next=${encodeURIComponent(path)}`);
    setProblem(reply.message);
    setClaiming(false);
  }

  async function confirmPayment(receipt: Receipt) {
    setView({ step: "busy", message: "Confirming your payment" });
    const reply = await send<{ paymentId: string; url: string }>("/api/payments/razorpay/verify", receipt);
    if (reply.ok) {
      pending.clear(product.slug);
      return setView({ step: "paid", ...reply.data });
    }
    if (reply.status === 410) pending.clear(product.slug);
    setView({ step: "unconfirmed", receipt, message: reply.message });
  }

  async function pay(event: FormEvent) {
    event.preventDefault();
    setView({ step: "busy", message: "Opening secure payment" });
    const [reply, loaded] = await Promise.all([send<Order>("/api/payments/razorpay/create-order", { product: product.slug, ...(!me && { email }), currency: offer.currency, price: offer.price, coupon: coupon?.code, source: trafficSource() }), loadRazorpay()]);
    if (!reply.ok) return setView({ step: "form", message: reply.message, offer: reply.data.offer as Offer | undefined });
    if (!loaded) return setView({ step: "form", message: "The payment window was blocked. Check your connection or ad blocker, then try again. You have not been charged." });
    if (reply.data.switched) return setView({ step: "switched", order: reply.data, from: offer.currency });
    openRazorpay(reply.data);
  }

  function openRazorpay(order: Order) {
    let failure = "";
    const checkout = new window.Razorpay!({
      key: order.key, order_id: order.orderId, amount: order.amount, currency: order.currency,
      name: "Mortal Tech School", description: order.title, prefill: order.prefill, theme: { color: "#050507" },
      handler: (receipt: Receipt) => {
        pending.save(product.slug, receipt);
        dialog.current?.showModal();
        void confirmPayment(receipt);
      },
      modal: {
        ondismiss: () => {
          // A bank can refuse one currency and accept another. Offer dollars, but never switch without asking.
          const retry = failure && !["USD", "INR"].includes(order.currency) ? { currency: "USD", price: cost("USD") } : undefined;
          setView({ step: "form", message: failure ? `The payment didn't go through: ${failure}` : "Payment cancelled. You have not been charged.", offer: retry });
          dialog.current?.showModal();
        },
      },
    });
    checkout.on("payment.failed", (result) => { failure = result.error?.description ?? "your bank declined it."; });
    dialog.current?.close(); // an open dialog would sit on top of Razorpay's window
    checkout.open();
  }

  return (
    <>
      <button type="button" disabled={claiming} onClick={selling && free ? claim : open} className={`btn btn-main ${className}`}>
        {claiming ? "Opening…" : product.waitlist ? "Join the waitlist" : !selling ? "Notify me" : preorder ? "Pre-order" : label ? label : free ? (product.kind === "course" ? "Enrol for free" : "Get it free") : product.kind === "course" ? "Enrol now" : "Buy now"}<span className="sr-only">: {product.title}</span>
      </button>
      {problem && <p role="alert" className="mb-3 text-sm text-warn">{problem}</p>}
      <Dialog ref={dialog} title={product.title}>
        {!selling && view.step === "form" ? (
          <>
            <p className="mb-5 text-muted">{product.waitlist ? "This is planned and not open yet. Leave your email and we'll write once, when it opens." : "Enrolment is closed right now. Leave your email and we'll write when it opens."}</p>
            <LeadForm interest={product.slug} button="Notify me" done={<p>Saved. We&apos;ll email you when enrolment opens.</p>} />
          </>
        ) : view.step === "form" ? (
          <form onSubmit={pay}>
            {view.message && <p role="alert" className="mb-5 border-l-2 border-warn pl-3 text-sm">{view.message}{view.offer && ` The price is now ${format(view.offer.price, view.offer.currency)}.`}</p>}
            <p className="font-mono text-3xl font-semibold tracking-[-0.03em]">{format(offer.price, offer.currency)}</p>
            <p className="mt-1 text-sm text-muted">{coupon && <span className="block text-ok">{coupon.code}: {coupon.percent}% off. <button type="button" className="link" onClick={() => setCoupon(null)}>Take it off</button></span>}{offer.currency === "INR" ? "One payment. Nothing is added at checkout." : "One payment, with no Indian GST added. Your bank may charge a conversion fee."}</p>
            {preorder ? <p className="mt-4 border-l-2 border-warn pl-3 text-sm"><strong>This is a pre-order.</strong> It isn&apos;t ready yet. You pay now, and {product.kind === "course" ? "each lesson" : "every file"} opens in your account as soon as we add it.</p> : product.lessonsReady < product.lessons && product.kind === "course" && <p className="mt-4 border-l-2 border-warn pl-3 text-sm">{product.lessonsReady} of {product.lessons} lessons are available today. We&apos;re still adding the rest.</p>}
            {me ? <p className="mt-5 text-sm text-muted">It will be added to your account, <strong className="break-all text-ink">{me}</strong>.</p> : <>
            <label className="label mt-5" htmlFor={`${id}-email`}>Email</label>
            <input id={`${id}-email`} type="email" required maxLength={200} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field" placeholder="you@example.com" />
            <p className="mt-1.5 text-sm text-muted">Your purchase goes to this email, so check it&apos;s right. Have an account? <a className="link" href={`/login?next=${encodeURIComponent(path)}`}>Sign in first</a>.</p></>}
            {!coupon && <CouponField product={product.slug} onFound={setCoupon} />}
            <button className="btn btn-main mt-4 w-full">Pay {format(offer.price, offer.currency)}</button>
            <p className="mt-3 text-sm text-muted">{offer.currency === "INR" && region.tier === "india" ? "UPI, cards, NetBanking or wallets" : "International cards"}, through Razorpay. {preorder ? "You can ask for a refund until the first part opens" : "Sales are final once you have access"}: <a className="link" href="/policies#refunds">refund policy</a>.</p>
          </form>
        ) : view.step === "switched" ? (
          <div role="alert">
            <p>We can&apos;t take {view.from} yet, so this payment will be in {view.order.currency}.</p>
            <p className="mt-3 font-mono text-3xl font-semibold tracking-[-0.03em]">{format(view.order.price, view.order.currency)}</p>
            <button type="button" className="btn btn-main mt-4 w-full" onClick={() => openRazorpay(view.order)}>Pay {format(view.order.price, view.order.currency)}</button>
          </div>
        ) : view.step === "busy" ? (
          <p role="status" className="py-6 font-mono text-sm">{view.message} <span className="cursor" /></p>
        ) : view.step === "paid" ? (
          <div role="status">
            <p className="text-lg font-medium">Payment received. You&apos;re in.</p>
            <a className="btn btn-main mt-4 w-full" href={view.url}>{product.kind === "course" ? "Start learning" : "Open it"}</a>
            {!me && <a className="btn mt-3 w-full" href="/login?new=1">Create an account</a>}
            <p className="mt-4 text-sm text-muted">{me ? "It's in your account on every device." : "To open it on other devices, create an account with the same email in this browser."} Payment ID <span className="break-all font-mono text-ink">{view.paymentId}</span>.</p>
          </div>
        ) : (
          <div role="alert">
            <p>{view.message} If money left your account, don&apos;t pay again.</p>
            <button type="button" onClick={() => confirmPayment(view.receipt)} className="btn btn-main mt-4 w-full">Check again</button>
            <p className="mt-4 text-sm text-muted">Still stuck? Email <a className="link" href={`mailto:${SUPPORT}?subject=Payment ${view.receipt.razorpay_payment_id}`}>{SUPPORT}</a> with payment ID <span className="break-all font-mono text-ink">{view.receipt.razorpay_payment_id}</span>.</p>
          </div>
        )}
      </Dialog>
    </>
  );
}

/** Stays one quiet link until someone says they have a code. It isn't its own form, because it sits inside the payment form. */
function CouponField({ product, onFound }: { product: string; onFound: (coupon: { code: string; percent: number }) => void }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  async function check() {
    if (!code.trim()) return;
    setNote("Checking…");
    const reply = await send<{ code: string; percent: number }>("/api/coupons", { code, product });
    if (reply.ok) onFound(reply.data); else setNote(reply.message);
  }
  if (!open) return <button type="button" className="link mt-3 text-sm text-muted" onClick={() => setOpen(true)}>Have a discount code?</button>;
  return (
    <div className="mt-4">
      <div className="flex gap-2"><input aria-label="Discount code" className="field font-mono uppercase" maxLength={40} value={code} autoFocus onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void check(); } }} /><button type="button" className="btn" onClick={check}>Apply</button></div>
      <p role="status" className="mt-1.5 text-sm text-muted">{note}</p>
    </div>
  );
}
