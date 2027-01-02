/* The Enrol button and everything after it: signing in, questions, coupon, Razorpay's window and the thank-you. */
"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isFree, isPreorder, type Product } from "@/lib/catalog";
import { confirmPaid, paidAfterAll, pending, type Paid } from "@/lib/confirm-payment";
import { format, lessPercent, plus } from "@/lib/pricing";
import { loadRazorpay, type Receipt } from "@/lib/razorpay-window";
import { trafficSource } from "@/lib/source";
import { send } from "@/lib/send";
import { Dialog } from "./dialog";
import { LeadForm } from "./lead-form";
import { LoginForm, type Ways } from "./login-form";
import { usePricing, type Coupon } from "./pricing-context";

const SUPPORT = "mortaltechschool@gmail.com";

type Offer = { currency: string; price: number };
type Order = Offer & { orderId: string; amount: number; key: string; title: string; switched: boolean; prefill: { email?: string; contact?: string } };
type View =
  | { step: "account" }
  | { step: "form"; message?: string; offer?: Offer }
  | { step: "busy"; message: string }
  | { step: "problem"; message: string }
  | { step: "switched"; order: Order; from: string }
  | ({ step: "paid" } & Paid)
  | { step: "unconfirmed"; receipt: Receipt; message: string };

/** Products whose payment is being confirmed right now. The page can hold two of these buttons, and only one should ask. */
const confirming = new Set<string>();

/**
 * One press opens Razorpay. Someone who isn't signed in does that first, in a window on this page, and Razorpay follows by itself.
 * A form comes in between only where there is something to fill in: questions the admin added, an add-on, a price the buyer picks, or a pre-order.
 * `bump` is that add-on.
 */
export function EnrolButton({ product, className = "", label, bump = null }: { product: Product; className?: string; label?: string; bump?: Product | null }) {
  const { currency, price, onSale, me, buyer, offers, coupons, tryCode } = usePricing();
  const [ways, setWays] = useState<Ways | null>(null);
  const [added, setAdded] = useState(false);
  const [chosen, setChosen] = useState("");
  const [answers, setAnswers] = useState<string[]>([]);
  const page = product.page, questions = page.questions ?? [], special = Boolean(offers[product.id]);
  const coupon = special ? null : (coupons[product.id] ?? null);
  const preorder = isPreorder(product);
  /** What the account already says, so we don't ask it again. */
  const known = (q: { label: string; kind: string }) => (q.kind === "phone" ? buyer.phone && `+${buyer.phone.replace(/^\+/, "")}` : /^((what['’]?s|what is) )?(your )?(full )?name\??$/i.test(q.label.trim()) ? buyer.name : "");
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<View>({ step: "form" });
  const [opening, setOpening] = useState(false);
  const router = useRouter();
  const path = usePathname();
  const selling = onSale.includes(product.slug);
  const free = isFree(product);
  const least = (code: string, using = coupon) => price(product, code, false, using);
  const extra = (code: string) => (bump && page.bump ? lessPercent(price(bump, code, false, null), page.bump.percent, code) : 0);
  /** `own` is what the buyer typed, where they decide the price. It only counts in the currency they typed it in. */
  const own = page.anyPrice ? Math.max(Number(chosen) || 0, least(currency)) : 0;
  const cost = (code: string, using = coupon) => plus(own && code === currency ? own : least(code, using), added ? extra(code) : 0);
  const asks = Boolean(page.anyPrice || (bump && page.bump) || preorder || questions.some((q) => !known(q)));
  const offer: Offer = (view.step === "form" && view.offer) || { currency, price: cost(currency) };

  /** Everything goes into an account, so that comes first. Signing in happens right here, and then this carries on. */
  async function askAccount() {
    setView({ step: "account" });
    dialog.current?.showModal();
    if (!ways) setWays(await fetch("/api/auth/ways").then((r) => r.json() as Promise<Ways>).catch(() => ({ providers: [], codes: false })));
  }
  function signedIn() {
    router.refresh(); // the page now knows who they are, and what they already have
    dialog.current?.close();
    if (free) void claim(); else open();
  }
  const start = (using?: Coupon | null) => { if (selling && !me) void askAccount(); else if (selling && free) void claim(); else open(using); };
  const shared = typeof location === "undefined" ? undefined : new URLSearchParams(location.search).get("code")?.match(/^[\w-]{1,40}$/)?.[0], code = coupon?.code ?? shared;

  /** Coming back from Google: carry on with what they pressed. The page can hold two of these buttons, and the first one takes it. */
  const comeBack = useEffectEvent(async () => {
    const asked = new URLSearchParams(location.search);
    if (!me || !asked.has("enrol")) return;
    asked.delete("enrol");
    history.replaceState(null, "", location.pathname + (asked.size ? `?${asked}` : ""));
    const found = shared && !special && !free ? await tryCode(product, shared) : null;
    start(typeof found === "string" ? null : found);
  });
  /** On a shared computer, a payment someone else left behind is not this person's. */
  const saved = () => { const receipt = pending.read(product.slug); return receipt && (!receipt.buyer || !me || receipt.buyer === me) ? receipt : null; };
  /** A payment from an earlier visit that was never confirmed finishes by itself, with nothing to press. */
  const finishEarlier = useEffectEvent(() => {
    const receipt = saved();
    if (!me || !receipt || confirming.has(product.slug)) return false;
    dialog.current?.showModal();
    void confirmPayment(receipt);
    return true;
  });
  useEffect(() => { const soon = setTimeout(() => { if (!finishEarlier()) void comeBack(); }); return () => clearTimeout(soon); }, []); // once the window itself is on the page

  const show = (next: View) => { setView(next); if (!dialog.current?.open) dialog.current?.showModal(); };

  function open(using = coupon) {
    const receipt = saved();
    if (receipt) { show({ step: "busy", message: "Confirming your payment" }); void confirmPayment(receipt); }
    else if (!selling || asks) show({ step: "form" });
    else void pay({ currency, price: cost(currency, using) }, using);
  }

  /** Free things open in one click. */
  async function claim() {
    setOpening(true);
    const reply = await send<{ url: string }>("/api/enrol", { product: product.slug });
    if (reply.ok) return router.push(reply.data.url);
    setOpening(false);
    if (reply.status === 401) return askAccount();
    show({ step: "problem", message: reply.message });
  }

  async function confirmPayment(receipt: Receipt) {
    confirming.add(product.slug);
    setView({ step: "busy", message: "Confirming your payment" });
    const reply = await confirmPaid(product.slug, receipt);
    confirming.delete(product.slug);
    if (reply.ok) {
      show({ step: "paid", ...reply.data });
      // Straight into the course, unless there is a message to read first.
      if (!reply.data.thanks?.text && !reply.data.thanks?.link) setTimeout(() => location.assign(reply.data.url), 1200);
      return;
    }
    // Refunded, failed or unknown: asking again won't help, and they can start a new payment.
    if (reply.status === 404 || reply.status === 410) return show({ step: "problem", message: reply.message });
    show({ step: "unconfirmed", receipt, message: reply.message });
  }

  async function pay(now: Offer, using = coupon): Promise<void> {
    setOpening(true);
    if (dialog.current?.open) setView({ step: "busy", message: "Opening Razorpay" });
    const [reply, loaded] = await Promise.all([send<Order>("/api/payments/razorpay/create-order", { product: product.slug, currency: now.currency, price: now.price, coupon: using?.code, ...(own > 0 && now.currency === currency && { chosen: own }), ...(added && { bump: true }), ...(questions.length > 0 && { answers: questions.map((q, i) => known(q) || (answers[i] ?? "")) }), source: trafficSource() }), loadRazorpay()]);
    if (!reply.ok) {
      if (reply.status === 401) { setOpening(false); return askAccount(); }
      const paid = reply.data.paid as Receipt | undefined;
      if (paid) { setOpening(false); show({ step: "busy", message: "Confirming your payment" }); return confirmPayment(paid); }
      const fresh = reply.data.offer as Offer | undefined;
      // Signing in can bring up someone's own lower price. Nobody needs to be asked about paying less.
      if (fresh && fresh.currency === now.currency && fresh.price < now.price) return pay(fresh, using);
      setOpening(false);
      return show(fresh || asks ? { step: "form", message: reply.message, offer: fresh } : { step: "problem", message: reply.message });
    }
    setOpening(false);
    if (!loaded) return show({ step: "problem", message: "The payment window was blocked. Check your connection or ad blocker, then try again. You have not been charged." });
    if (reply.data.switched) return show({ step: "switched", order: reply.data, from: now.currency });
    openRazorpay(reply.data);
  }

  function openRazorpay(order: Order) {
    let failure = "";
    const checkout = new window.Razorpay!({
      key: order.key, order_id: order.orderId, amount: order.amount, currency: order.currency,
      name: "Mortal Tech School", description: order.title, prefill: order.prefill, theme: { color: "#050507" },
      handler: (receipt: Receipt) => {
        pending.save(product.slug, { ...receipt, buyer: me });
        if (!dialog.current?.open) dialog.current?.showModal();
        void confirmPayment(receipt);
      },
      modal: {
        ondismiss: () => {
          // A bank can refuse one currency and accept another. Offer dollars, but never switch without asking.
          // Someone who just closes the window is simply back on the page.
          if (failure && !["USD", "INR"].includes(order.currency)) show({ step: "form", message: `The payment didn't go through: ${failure}`, offer: { currency: "USD", price: cost("USD") } });
          void paidAfterAll(order.orderId).then((receipt) => {
            if (!receipt || confirming.has(product.slug)) return;
            pending.save(product.slug, { ...receipt, buyer: me });
            show({ step: "busy", message: "Confirming your payment" });
            void confirmPayment(receipt);
          });
        },
      },
    });
    checkout.on("payment.failed", (result) => { failure = result.error?.description ?? "your bank declined it."; });
    dialog.current?.close(); // an open dialog would sit on top of Razorpay's window
    checkout.open();
  }

  return (
    <>
      <button type="button" disabled={opening} onClick={() => start()} onPointerEnter={() => { if (selling && !free) void loadRazorpay(); }} className={`btn btn-main ${className}`}>
        {opening ? "Opening…" : product.waitlist ? "Join the waitlist" : !selling ? "Notify me" : preorder ? "Pre-order" : label ? label : free ? (product.kind === "course" ? "Enrol for free" : "Get it free") : product.kind === "course" ? "Enrol now" : "Buy now"}<span className="sr-only">: {product.title}</span>
      </button>
      <Dialog ref={dialog} title={view.step === "account" ? "First, your account" : product.title}>
        {view.step === "account" ? (
          <>
            <p className="-mt-2 mb-5 text-muted">{product.title} will be saved in it, so you can open it on any device.</p>
            {ways ? <LoginForm next={`${path}?enrol=1${code ? `&code=${code}` : ""}`} {...ways} isNew onDone={signedIn} /> : <div role="status" aria-label="Loading" className="grid gap-4"><div className="skeleton h-12" /><div className="skeleton h-12" /><div className="skeleton h-28" /></div>}
          </>
        ) : !selling && view.step === "form" ? (
          <>
            <p className="mb-5 text-muted">{product.waitlist ? "This is planned and not open yet. Leave your email and we'll write once, when it opens." : "Enrolment is closed right now. Leave your email and we'll write when it opens."}</p>
            <LeadForm interest={product.slug} button="Notify me" done={<p>Saved. We&apos;ll email you when enrolment opens.</p>} />
          </>
        ) : view.step === "form" ? (
          <form onSubmit={(e) => { e.preventDefault(); void pay(offer); }}>
            {view.message && <p role="alert" className="mb-5 border-l-2 border-warn pl-3 text-sm">{view.message}{view.offer && ` The price is now ${format(view.offer.price, view.offer.currency)}.`}</p>}
            <p className="font-mono text-3xl font-semibold tracking-[-0.03em]">{format(offer.price, offer.currency)}</p>
            <p className="mt-1 text-sm text-muted">{coupon && <span className="block text-ok">{coupon.code}: {coupon.percent}% off</span>}</p>
            {preorder && <p className="mt-4 border-l-2 border-warn pl-3 text-sm"><strong>This is a pre-order.</strong> It isn&apos;t ready yet. You pay now, and {product.kind === "course" ? "each lesson" : "every file"} opens in your account as soon as we add it.</p>}
            {page.anyPrice && !view.offer && <label className="mt-5 block"><span className="label">Pay what you want ({currency})</span><input type="number" inputMode="decimal" min={least(currency)} step="0.01" value={chosen} placeholder={String(least(currency))} onChange={(e) => setChosen(e.target.value)} className="field font-mono" /><span className="mt-1 block text-sm text-muted">At least {format(least(currency), currency)}.</span></label>}
            {questions.map((q, i) => !known(q) && <label key={i} className="mt-4 block"><span className="label">{q.label}{!q.required && " (optional)"}</span><input type={q.kind === "phone" ? "tel" : "text"} required={q.required} maxLength={500} autoComplete={q.kind === "phone" ? "tel" : undefined} value={answers[i] ?? ""} onChange={(e) => setAnswers(questions.map((_, n) => (n === i ? e.target.value : answers[n] ?? "")))} className="field" /></label>)}
            {bump && page.bump && <label className="mt-5 flex cursor-pointer gap-3 border border-dashed border-edge p-4"><input type="checkbox" className="mt-1 size-4 shrink-0 accent-signal" checked={added} onChange={(e) => { setAdded(e.target.checked); setView({ step: "form" }); }} /><span><strong>Add {bump.title} for {format(extra(offer.currency), offer.currency)}</strong>{page.bump.percent > 0 && <s className="ml-2 text-sm text-low">{format(price(bump, offer.currency, false, null), offer.currency)}</s>}{page.bump.text && <span className="mt-0.5 block text-sm text-muted">{page.bump.text}</span>}</span></label>}
            <button className="btn btn-main mt-4 w-full">Pay {format(offer.price, offer.currency)}</button>
          </form>
        ) : view.step === "switched" ? (
          <div role="alert">
            <p>We can&apos;t take {view.from} yet, so this payment will be in {view.order.currency}.</p>
            <p className="mt-3 font-mono text-3xl font-semibold tracking-[-0.03em]">{format(view.order.price, view.order.currency)}</p>
            <button type="button" className="btn btn-main mt-4 w-full" onClick={() => openRazorpay(view.order)}>Pay {format(view.order.price, view.order.currency)}</button>
          </div>
        ) : view.step === "problem" ? (
          <div role="alert"><p>{view.message}</p><button type="button" className="btn btn-main mt-5 w-full" onClick={() => { dialog.current?.close(); start(); }}>Try again</button></div>
        ) : view.step === "busy" ? (
          <p role="status" className="py-6 font-mono text-sm">{view.message} <span className="cursor" /></p>
        ) : view.step === "paid" ? (
          <div role="status">
            <p className="text-lg font-medium">Payment received. You&apos;re in.</p>
            {view.thanks?.text && <p className="mt-3 whitespace-pre-line text-muted">{view.thanks.text}</p>}
            {view.thanks?.link && <a className="link mt-3 inline-block break-all" href={view.thanks.link} target="_blank" rel="noreferrer">{view.thanks.link}</a>}
            <a className="btn btn-main mt-4 w-full" href={view.url}>{product.kind === "course" ? "Start learning" : "Open it"}</a>
            <p className="mt-4 text-sm text-muted">It&apos;s in your account on every device. Payment ID <span className="break-all font-mono text-ink">{view.paymentId}</span>.</p>
          </div>
        ) : (
          <div role="alert">
            <p>{view.message} If money left your account, don&apos;t pay again. We keep checking with Razorpay, and it opens by itself as soon as they confirm. You can close this page.</p>
            <button type="button" onClick={() => confirmPayment(view.receipt)} className="btn btn-main mt-4 w-full">Check again</button>
            <p className="mt-4 text-sm text-muted">Still stuck? Email <a className="link" href={`mailto:${SUPPORT}?subject=Payment ${view.receipt.razorpay_payment_id}`}>{SUPPORT}</a> with payment ID <span className="break-all font-mono text-ink">{view.receipt.razorpay_payment_id}</span>.</p>
          </div>
        )}
      </Dialog>
    </>
  );
}
