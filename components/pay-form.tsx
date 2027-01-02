/* The form on a payment link. */
"use client";

import { useEffect, useEffectEvent, useState, type FormEvent } from "react";
import { confirmPaid, paidAfterAll, pending, type Paid } from "@/lib/confirm-payment";
import { format } from "@/lib/pricing";
import { loadRazorpay, type Receipt } from "@/lib/razorpay-window";
import { send } from "@/lib/send";

type Link = { slug: string; amount: number | null; currency: string; askPhone: boolean; payer: { name?: string; email?: string; phone?: string } };
type Order = { orderId: string; amount: number; currency: string; key: string; title: string; prefill: Record<string, string> };

export function PayForm({ link }: { link: Link }) {
  const [amount, setAmount] = useState(""), [busy, setBusy] = useState(""), [problem, setProblem] = useState(""), [paid, setPaid] = useState<Paid | null>(null), [stuck, setStuck] = useState<Receipt | null>(null);

  async function confirm(receipt: Receipt) {
    setBusy("Checking your payment…");
    setProblem("");
    const reply = await confirmPaid(`link_${link.slug}`, receipt);
    setBusy("");
    if (reply.ok) { setStuck(null); setPaid(reply.data); }
    else { setStuck(reply.status === 404 || reply.status === 410 ? null : receipt); setProblem(reply.message); }
  }
  /** A payment that wasn't confirmed before the page was closed or reloaded. */
  const finishEarlier = useEffectEvent(() => { const receipt = pending.read(`link_${link.slug}`); if (receipt) void confirm(receipt); });
  useEffect(() => { const soon = setTimeout(finishEarlier); return () => clearTimeout(soon); }, []);

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget), text = (key: string) => String(data.get(key) ?? "").trim();
    setBusy("Opening the payment window…");
    setProblem("");
    const [reply, loaded] = await Promise.all([send<Order>("/api/payments/link", { slug: link.slug, name: text("name"), email: text("email"), phone: text("phone"), ...(link.amount === null ? { amount: Number(amount) } : { seen: `${link.amount} ${link.currency}` }) }), loadRazorpay()]);
    setBusy("");
    if (!reply.ok) return setProblem(reply.message);
    if (!loaded) return setProblem("The payment window was blocked. Check your connection or ad blocker, then try again. You have not been charged.");
    const order = reply.data;
    let failure = "";
    const checkout = new window.Razorpay!({
      key: order.key, order_id: order.orderId, amount: order.amount, currency: order.currency, name: "Mortal Tech School", description: order.title, prefill: order.prefill, theme: { color: "#050507" },
      handler: (receipt: Receipt) => { pending.save(`link_${link.slug}`, receipt); void confirm(receipt); },
      modal: { ondismiss: () => {
        setProblem(failure ? `The payment didn't go through: ${failure}` : "The payment window was closed. If money already left your account, don't pay again: this page finds the payment by itself in a minute, and your receipt comes by email.");
        void paidAfterAll(order.orderId).then((receipt) => { if (receipt) { pending.save(`link_${link.slug}`, receipt); void confirm(receipt); } });
      } },
    });
    checkout.on("payment.failed", (e) => { failure = e.error?.description ?? "your bank refused it"; });
    checkout.open();
  }

  if (paid)
    return (
      <div role="status"><p className="font-display text-2xl font-semibold text-ok">Payment received</p><p className="mt-2 text-muted">Thank you. We have emailed you a receipt. Payment ID: <span className="break-all font-mono">{paid.paymentId}</span></p>
        {paid.thanks?.text && <p className="mt-5 whitespace-pre-line">{paid.thanks.text}</p>}
        {paid.thanks?.link && <a className="btn btn-main mt-5" href={paid.thanks.link} target="_blank" rel="noopener noreferrer">Continue</a>}</div>
    );
  const sum = link.amount ?? Number(amount);
  return (
    <form onSubmit={pay} className="grid gap-4">
      {link.amount === null && <label><span className="label">Amount ({link.currency})</span><input type="number" required min={1} step="0.01" inputMode="decimal" className="field font-mono" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>}
      <label><span className="label">Your name</span><input name="name" required minLength={2} maxLength={100} autoComplete="name" defaultValue={link.payer.name} className="field" /></label>
      <label><span className="label">Email for the receipt</span><input name="email" type="email" required autoComplete="email" defaultValue={link.payer.email} className="field" /></label>
      {link.askPhone && <label><span className="label">Phone number, with country code</span><input name="phone" type="tel" required maxLength={30} autoComplete="tel" placeholder="+91 98765 43210" defaultValue={link.payer.phone} className="field" /></label>}
      <button className="btn btn-main" disabled={Boolean(busy || stuck)}>{busy || (sum > 0 ? `Pay ${format(sum, link.currency)}` : "Pay")}</button>
      <p className="text-sm text-low">UPI, QR, cards, NetBanking and wallets. Razorpay handles the payment, and we never see your card details.</p>
      {problem && <p role="alert" className="text-warn">{problem}</p>}
      {stuck && <button type="button" className="btn" disabled={Boolean(busy)} onClick={() => void confirm(stuck)}>Check my payment again</button>}
    </form>
  );
}
