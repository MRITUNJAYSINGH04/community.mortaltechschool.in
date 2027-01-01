"use client";

import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isFree, isPreorder, type Product } from "@/lib/catalog";
import { format, lessPercent, plus } from "@/lib/pricing";
import { loadRazorpay, type Receipt } from "@/lib/razorpay-window";
import { trafficSource } from "@/lib/source";
import { send } from "@/lib/send";
import { Dialog } from "./dialog";
import { LeadForm } from "./lead-form";
import { LoginForm, type Ways } from "./login-form";
import { usePricing } from "./pricing-context";

const SUPPORT = "mortaltechschool@gmail.com";

type Offer = { currency: string; price: number };
type Order = Offer & { orderId: string; amount: number; key: string; title: string; switched: boolean; prefill: { email?: string; contact?: string } };
type View =
  | { step: "account" }
  | { step: "form"; message?: string; offer?: Offer }
  | { step: "busy"; message: string }
  | { step: "switched"; order: Order; from: string }
  | { step: "paid"; paymentId: string; url: string; thanks?: { text?: string; link?: string } }
  | { step: "unconfirmed"; receipt: Receipt; message: string };

/** Keeps an unconfirmed payment in this browser, so closing the tab at the wrong moment does not lose the purchase. */
const pending = {
  read: (slug: string): Receipt | null => { try { return JSON.parse(localStorage.getItem(`mts_pending_${slug}`) ?? "null"); } catch { return null; } },
  save: (slug: string, receipt: Receipt) => { try { localStorage.setItem(`mts_pending_${slug}`, JSON.stringify(receipt)); } catch { /* storage is blocked */ } },
  clear: (slug: string) => { try { localStorage.removeItem(`mts_pending_${slug}`); } catch { /* storage is blocked */ } },
};

/** `bump` is the add-on offered at checkout. Nobody pays before they have an account to keep it in. */
export function EnrolButton({ product, className = "", label, bump = null }: { product: Product; className?: string; label?: string; bump?: Product | null }) {
  const { currency, price, region, onSale, me, buyer, offers } = usePricing();
  const [ways, setWays] = useState<Ways | null>(null);
  const [added, setAdded] = useState(false);
  const [chosen, setChosen] = useState("");
  const [answers, setAnswers] = useState<string[]>([]);
  const page = product.page, questions = page.questions ?? [], special = Boolean(offers[product.id]);
  const [coupon, setCoupon] = useState<{ code: string; percent: number } | null>(null);
  const preorder = isPreorder(product);
  /** What the account already says, so we don't ask it again. */
  const known = (q: { label: string; kind: string }) => (q.kind === "phone" ? buyer.phone && `+${buyer.phone.replace(/^\+/, "")}` : /^((what['’]?s|what is) )?(your )?(full )?name\??$/i.test(q.label.trim()) ? buyer.name : "");
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<View>({ step: "form" });
  const [claiming, setClaiming] = useState(false);
  const [problem, setProblem] = useState("");
  const router = useRouter();
  const path = usePathname();
  const selling = onSale.includes(product.slug);
  const free = isFree(product);
  const least = (code: string) => (coupon && !special ? lessPercent(price(product, code), coupon.percent, code) : price(product, code));
  const extra = (code: string) => (bump && page.bump ? lessPercent(price(bump, code), page.bump.percent, code) : 0);
  /** `own` is what the buyer typed, where they decide the price. It only counts in the currency they typed it in. */
  const own = page.anyPrice ? Math.max(Number(chosen) || 0, least(currency)) : 0;
  const cost = (code: string) => plus(own && code === currency ? own : least(code), added ? extra(code) : 0);
  const offer: Offer = (view.step === "form" && view.offer) || { currency, price: cost(currency) };

  /** A shared link such as ?code=LAUNCH20 puts the code in by itself. */
  async function openLink() {
    const code = new URLSearchParams(location.search).get("code");
    if (!code || coupon || special || free) return;
    const reply = await send<{ code: string; percent: number }>("/api/coupons", { code: code.slice(0, 40), product: product.slug });
    if (reply.ok) setCoupon(reply.data);
  }

  /** Everything goes into an account, so that comes first. Signing in happens right here, and then this carries on. */
  async function askAccount() {
    setView({ step: "account" });
    dialog.current?.showModal();
    if (!ways) setWays(await fetch("/api/auth/ways").then((r) => r.json() as Promise<Ways>).catch(() => ({ providers: [], codes: false })));
  }
  function signedIn() {
    router.refresh(); // the page now knows who they are, and what they already have
    if (free) void claim(); else open();
  }
  const start = () => { if (selling && !me) void askAccount(); else if (selling && free) void claim(); else open(); };
  const code = typeof location === "undefined" ? null : new URLSearchParams(location.search).get("code")?.match(/^[\w-]{1,40}$/)?.[0];

  /** Coming back from Google: carry on with what they pressed. The page can hold two of these buttons, and the first one takes it. */
  const comeBack = useEffectEvent(() => {
    const asked = new URLSearchParams(location.search);
    if (!me || !asked.has("enrol")) return;
    asked.delete("enrol");
    history.replaceState(null, "", location.pathname + (asked.size ? `?${asked}` : ""));
    start();
  });
  useEffect(() => { const soon = setTimeout(comeBack); return () => clearTimeout(soon); }, []); // once the window itself is on the page

  function open() {
    void openLink();
    const receipt = pending.read(product.slug);
    if (receipt) void confirmPayment(receipt);
    else setView({ step: "form" });
    if (!dialog.current?.open) dialog.current?.showModal();
  }

  /** Free things open in one click. */
  async function claim() {
    setClaiming(true);
    setProblem("");
    if (dialog.current?.open) setView({ step: "busy", message: "Opening it" });
    const reply = await send<{ url: string }>("/api/enrol", { product: product.slug });
    if (reply.ok) return router.push(reply.data.url);
    setClaiming(false);
    if (reply.status === 401) return askAccount();
    dialog.current?.close();
    setProblem(reply.message);
  }

  async function confirmPayment(receipt: Receipt) {
    setView({ step: "busy", message: "Confirming your payment" });
    const reply = await send<{ paymentId: string; url: string; thanks?: { text?: string; link?: string } }>("/api/payments/razorpay/verify", receipt);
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
    const [reply, loaded] = await Promise.all([send<Order>("/api/payments/razorpay/create-order", { product: product.slug, currency: offer.currency, price: offer.price, coupon: special ? undefined : coupon?.code, ...(own > 0 && offer.currency === currency && { chosen: own }), ...(added && { bump: true }), ...(questions.length > 0 && { answers: questions.map((q, i) => known(q) || (answers[i] ?? "")) }), source: trafficSource() }), loadRazorpay()]);
    if (!reply.ok && reply.status === 401) return askAccount();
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
      <button type="button" disabled={claiming} onClick={start} className={`btn btn-main ${className}`}>
        {claiming ? "Opening…" : product.waitlist ? "Join the waitlist" : !selling ? "Notify me" : preorder ? "Pre-order" : label ? label : free ? (product.kind === "course" ? "Enrol for free" : "Get it free") : product.kind === "course" ? "Enrol now" : "Buy now"}<span className="sr-only">: {product.title}</span>
      </button>
      {problem && <p role="alert" className="mb-3 text-sm text-warn">{problem}</p>}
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
          <form onSubmit={pay}>
            {view.message && <p role="alert" className="mb-5 border-l-2 border-warn pl-3 text-sm">{view.message}{view.offer && ` The price is now ${format(view.offer.price, view.offer.currency)}.`}</p>}
            <p className="font-mono text-3xl font-semibold tracking-[-0.03em]">{format(offer.price, offer.currency)}</p>
            <p className="mt-1 text-sm text-muted">{coupon && !special && <span className="block text-ok">{coupon.code}: {coupon.percent}% off. <button type="button" className="link" onClick={() => setCoupon(null)}>Take it off</button></span>}{offer.currency === "INR" ? "One payment. Nothing is added at checkout." : "One payment, with no Indian GST added. Your bank may charge a conversion fee."}</p>
            {preorder ? <p className="mt-4 border-l-2 border-warn pl-3 text-sm"><strong>This is a pre-order.</strong> It isn&apos;t ready yet. You pay now, and {product.kind === "course" ? "each lesson" : "every file"} opens in your account as soon as we add it.</p> : product.lessonsReady < product.lessons && product.kind === "course" && <p className="mt-4 border-l-2 border-warn pl-3 text-sm">{product.lessonsReady} of {product.lessons} lessons are available today. We&apos;re still adding the rest.</p>}
            {me && <p className="mt-5 text-sm text-muted">It goes into your account, <strong className="break-all text-ink">{me}</strong>.</p>}
            {page.anyPrice && !view.offer && <label className="mt-5 block"><span className="label">Pay what you want ({currency})</span><input type="number" inputMode="decimal" min={least(currency)} step="0.01" value={chosen} placeholder={String(least(currency))} onChange={(e) => setChosen(e.target.value)} className="field font-mono" /><span className="mt-1 block text-sm text-muted">At least {format(least(currency), currency)}.</span></label>}
            {questions.map((q, i) => !known(q) && <label key={i} className="mt-4 block"><span className="label">{q.label}{!q.required && " (optional)"}</span><input type={q.kind === "phone" ? "tel" : "text"} required={q.required} maxLength={500} autoComplete={q.kind === "phone" ? "tel" : undefined} value={answers[i] ?? ""} onChange={(e) => setAnswers(questions.map((_, n) => (n === i ? e.target.value : answers[n] ?? "")))} className="field" /></label>)}
            {bump && page.bump && <label className="mt-5 flex cursor-pointer gap-3 border border-dashed border-edge p-4"><input type="checkbox" className="mt-1 size-4 shrink-0 accent-signal" checked={added} onChange={(e) => { setAdded(e.target.checked); setView({ step: "form" }); }} /><span><strong>Add {bump.title} for {format(extra(offer.currency), offer.currency)}</strong>{page.bump.percent > 0 && <s className="ml-2 text-sm text-low">{format(price(bump, offer.currency), offer.currency)}</s>}{page.bump.text && <span className="mt-0.5 block text-sm text-muted">{page.bump.text}</span>}</span></label>}
            {!coupon && !special && <CouponField product={product.slug} onFound={setCoupon} />}
            <button className="btn btn-main mt-4 w-full">Pay {format(offer.price, offer.currency)}</button>
            <p className="mt-3 text-sm text-muted">{offer.currency === "INR" && region.tier === "india" ? "UPI, cards, NetBanking or wallets" : "International cards"}, through Razorpay. {page.refund ? "See the refund policy below." : <>{preorder ? "You can ask for a refund until the first part opens" : "Sales are final once you have access"}: <a className="link" href="/policies#refunds">refund policy</a>.</>}</p>
            {([["Refund policy for this", page.refund], ["Terms for this", page.terms]] as const).map(([name, text]) => text && <details key={name} className="mt-2 text-sm text-muted"><summary className="cursor-pointer">{name}</summary><p className="mt-2 whitespace-pre-line">{text}</p></details>)}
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
            {view.thanks?.text && <p className="mt-3 whitespace-pre-line text-muted">{view.thanks.text}</p>}
            {view.thanks?.link && <a className="link mt-3 inline-block break-all" href={view.thanks.link} target="_blank" rel="noreferrer">{view.thanks.link}</a>}
            <a className="btn btn-main mt-4 w-full" href={view.url}>{product.kind === "course" ? "Start learning" : "Open it"}</a>
            <p className="mt-4 text-sm text-muted">It&apos;s in your account on every device. Payment ID <span className="break-all font-mono text-ink">{view.paymentId}</span>.</p>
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
