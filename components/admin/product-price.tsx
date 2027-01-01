/* Admin, step 3 of the editor: price, sale, coupons and access time. */
"use client";

import { useRef } from "react";
import type { Zones } from "@/lib/pricing";
import type { EditorProduct } from "@/lib/store";
import { Block, Choices, Switch } from "./choices";
import { Coupons, type CouponRow } from "./coupons";
import { PriceFields } from "./price-fields";
import type { Change } from "./product-editor";

type Mode = "fixed" | "any" | "free" | "soon";

/** Everything about money for one product: how it is priced, for how much, for how long, and its discount codes. */
export function ProductPrice({ product: p, change, zones, coupons, payments, link }: { product: EditorProduct; change: Change; zones: Zones; coupons: CouponRow[] | null; payments: boolean; link: string }) {
  const free = p.priceInr === 0 && p.priceUsd === 0, mode: Mode = p.waitlist ? "soon" : free ? "free" : p.page.anyPrice ? "any" : "fixed";
  // Going to Free and back shouldn't lose the price that was there.
  const before = useRef({ priceInr: p.priceInr || 499, priceUsd: p.priceUsd || 19, pricePpp: p.pricePpp, saleInr: p.saleInr, saleUsd: p.saleUsd });
  const choose = (to: Mode) => change((d) => {
    if (d.priceInr > 0) before.current = { priceInr: d.priceInr, priceUsd: d.priceUsd, pricePpp: d.pricePpp, saleInr: d.saleInr, saleUsd: d.saleUsd };
    d.waitlist = to === "soon";
    d.page.anyPrice = to === "any" || undefined;
    if (to === "free") Object.assign(d, { priceInr: 0, priceUsd: 0, pricePpp: null, saleInr: null, saleUsd: null });
    if (to === "fixed" || to === "any") Object.assign(d, before.current, to === "any" && { saleInr: null, saleUsd: null });
  });
  return (
    <div className="grid max-w-3xl gap-10">
      <Block title="Pricing">
        <Choices name="Pricing" value={mode} onChange={choose} options={[
          { id: "fixed", title: "Fixed price", text: "One payment through Razorpay: UPI, QR, cards, NetBanking and wallets." },
          { id: "any", title: "Customer decides the price", text: "Buyers pay what they want, from the least you set." },
          { id: "free", title: "Free", text: "Anyone who signs in opens it in one click." },
          { id: "soon", title: "Not open yet", text: "Shows a waitlist. No price appears and nobody can enrol." },
        ]} />
        {(mode === "fixed" || mode === "any") && <p className={`text-sm ${payments ? "text-ok" : "text-warn"}`}>{payments ? "Razorpay is connected. Money goes to your Razorpay account." : "Razorpay isn't connected, so nobody can pay yet. Add its keys in Vercel."}</p>}
        <p className="text-sm text-muted">You can switch between free and paid at any time. People who already have it keep it.</p>
      </Block>
      {(mode === "fixed" || mode === "any") && <Block title="Price"><PriceFields product={p} change={change} zones={zones} /></Block>}
      {!free && mode !== "soon" && coupons && (
        <Block title="Discount coupons" text={`Codes for this ${p.kind === "course" ? "course" : "product"}. They work as soon as you add them. “Copy link” gives a link with the code already in it.`}>
          <Coupons coupons={coupons} only={{ id: p.id, link }} />
        </Block>
      )}
      <Block title={p.kind === "course" ? "Course validity" : "How long buyers keep it"}>
        <Choices name="Validity" value={p.page.days ? "limited" : "lifetime"} onChange={(to) => change((d) => { d.page.days = to === "limited" ? 365 : undefined; })} options={[
          { id: "lifetime", title: "Lifetime access", text: "People keep it forever." }, { id: "limited", title: "Limited access", text: "Access ends after a set time." },
        ]} />
        {p.page.days !== undefined && <label className="max-w-xs"><span className="label">Days of access</span><input type="number" min={1} max={3650} className="field font-mono" value={p.page.days || ""} onChange={(e) => change((d) => { d.page.days = Number(e.target.value); })} /><span className="mt-1 block text-sm text-low">Counts from the day each person joins. People who have it now aren&apos;t affected.</span></label>}
      </Block>
      {mode !== "soon" && !free && <Switch title="Sell it before it's ready" text="The button says “Pre-order” until the first lesson or file is added, and buyers are told more is coming." on={p.presell} onChange={(on) => change((d) => { d.presell = on; })} />}
    </div>
  );
}
