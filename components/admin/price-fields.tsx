/* Admin: a product's price in each part of the world. */
"use client";

import { useState } from "react";
import { FALLBACK_RATES, format, priceIn, regionFor, ZONES, type ZoneId, type Zones } from "@/lib/pricing";
import type { EditorProduct } from "@/lib/store";
import { Switch } from "./choices";
import { Money } from "./fields";

const place = new Intl.DisplayNames("en", { type: "region" });
type Priced = Pick<EditorProduct, "priceInr" | "priceUsd" | "pricePpp" | "saleInr" | "saleUsd" | "autoPrice" | "fixed"> & { zonePrices?: EditorProduct["zonePrices"] };
export const baseOf = (p: Priced) => ({ INR: p.priceInr, USD: p.priceUsd, ppp: p.pricePpp, saleINR: p.saleInr, saleUSD: p.saleUsd, auto: p.autoPrice, fixed: p.fixed, zones: p.zonePrices as Record<string, number> });

/** What people in each part of the world would see. Uses saved exchange rates, so the live price can differ a little. */
export function PricePreview({ product, zones }: { product: Priced; zones: Zones }) {
  if (!(product.priceInr >= 1)) return null;
  const shown = ["IN", ...(Object.keys(ZONES) as ZoneId[]).map((id) => ZONES[id].sample), "GB", "VN"];
  return (
    <div className="panel p-5">
      <p className="text-sm text-muted">About what people will see:</p>
      <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-4">{shown.map((code) => { const region = regionFor(code, zones); return <li key={code}><span suppressHydrationWarning className="block text-sm text-low">{place.of(code)}</span><span suppressHydrationWarning className="font-mono">{format(priceIn(baseOf(product), region, region.currency, FALLBACK_RATES), region.currency)}</span></li>; })}</ul>
    </div>
  );
}

export function PriceFields({ product: p, change, zones }: { product: EditorProduct; change: (edit: (draft: EditorProduct) => void) => void; zones: Zones }) {
  const [country, setCountry] = useState("US");
  const off = p.saleInr && p.priceInr ? Math.round((1 - p.saleInr / p.priceInr) * 100) : 0;
  // What was asked for, kept apart from what rounding makes of it, so typing a price doesn't change it digit by digit.
  const [percent, setPercent] = useState(off);
  const discount = (d: EditorProduct, percent: number) => {
    const cut = (price: number, step: number) => Math.max(1, Math.round((price * (100 - percent)) / 100 / step) * step);
    d.saleInr = percent > 0 ? cut(d.priceInr, 1) : null;
    d.saleUsd = percent > 0 && !d.autoPrice ? cut(d.priceUsd, 0.5) : null;
  };
  const again = (d: EditorProduct) => { if (d.saleInr !== null && percent > 0 && d.priceInr >= 1) discount(d, percent); };
  return (
    <div className="grid gap-6">
      <Money label={p.page.anyPrice ? "The least they can pay (₹)" : "Price (₹)"} value={p.priceInr} onChange={(v) => change((d) => { d.priceInr = v ?? 0; again(d); })} />
      {!p.page.anyPrice && (
        <Switch title="Offer a discounted price" text="The full price is shown crossed out. Only use a full price you have really charged." on={p.saleInr !== null} onChange={(on) => { setPercent(on ? 20 : 0); change((d) => discount(d, on ? 20 : 0)); }}>
          {p.saleInr !== null && <div className="grid items-end gap-5 sm:grid-cols-[1fr_1fr_auto]">
            <Money label="Discounted price (₹)" value={p.saleInr} onChange={(v) => { setPercent(v && p.priceInr ? Math.max(0, Math.round((1 - v / p.priceInr) * 100)) : 0); change((d) => { d.saleInr = v ?? 0; }); }} />
            <label className="block"><span className="label">Discount (%)</span><input className="field font-mono" type="number" min={1} max={95} step={1} value={percent || ""} onChange={(e) => { const n = Math.min(95, Math.max(0, Math.round(Number(e.target.value)))); setPercent(n); if (n) change((d) => discount(d, n)); }} /></label>
            <p className="min-h-11 self-end py-2.5 font-mono text-sm">₹{p.saleInr} <s className="text-low">₹{p.priceInr}</s> <span className={off > 90 ? "text-warn" : "text-ok"}>({off}% off)</span></p>
            {off > 90 && <p role="alert" className="text-sm text-warn sm:col-span-3">That is almost free. Check the discounted price before you save.</p>}
          </div>}
        </Switch>
      )}
      <fieldset className="grid gap-3">
        <legend className="label">Prices outside India</legend>
        <label className="flex cursor-pointer gap-3"><input type="radio" name="abroad" className="mt-1 size-4 shrink-0 accent-signal" checked={p.autoPrice} onChange={() => change((d) => { d.autoPrice = true; d.saleUsd = null; })} /><span>Work them out for me<span className="block text-sm text-muted">From the Indian price, in that country&apos;s money.</span></span></label>
        <label className="flex cursor-pointer gap-3"><input type="radio" name="abroad" className="mt-1 size-4 shrink-0 accent-signal" checked={!p.autoPrice} onChange={() => change((d) => { d.autoPrice = false; again(d); })} /><span>I&apos;ll set a price in dollars<span className="block text-sm text-muted">Everyone outside India pays this, shown in their own money.</span></span></label>
      </fieldset>
      {!p.autoPrice && (
        <div className="grid items-start gap-5 sm:grid-cols-3">
          <Money label="Everywhere else ($)" value={p.priceUsd} onChange={(v) => change((d) => { d.priceUsd = v ?? 0; again(d); })} />
          <Money label="Lower-income countries ($, optional)" value={p.pricePpp} onChange={(v) => change((d) => { d.pricePpp = v; })} />
          <Money label="After discount ($)" value={p.saleUsd} onChange={(v) => change((d) => { d.saleUsd = v; })} />
        </div>
      )}

      {p.autoPrice && (
        <div>
          <p className="label">Price for each part of the world (₹)</p>
          <p className="mb-3 text-sm text-muted">We suggest these. Type over any of them for this {p.kind === "course" ? "course" : "product"}. Buyers see it in their own money.</p>
          <ul className="panel divide-y divide-line">
            <li className="flex items-center gap-4 px-4 py-2.5"><span className="min-w-0 flex-1">India</span><span className="w-36 px-3 font-mono text-muted">{p.saleInr ?? p.priceInr}</span></li>
            {(Object.keys(ZONES) as ZoneId[]).map((id) => (
              <li key={id} className="flex items-center gap-4 px-4 py-2.5"><span className="min-w-0 flex-1">{ZONES[id].name}</span>
                <input aria-label={`Price in rupees: ${ZONES[id].name}`} type="number" min={1} className="field w-36 font-mono" placeholder={String(Math.round((p.saleInr ?? p.priceInr) * zones[id]))} value={p.zonePrices[id] ?? ""} onChange={(e) => change((d) => { if (e.target.value) d.zonePrices[id] = Number(e.target.value); else delete d.zonePrices[id]; })} /></li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <p className="label">An exact price for one country (optional)</p>
        <ul className="grid max-w-md gap-2">{Object.entries(p.fixed).map(([code, amount]) => (
          <li key={code} className="flex items-center gap-3"><span className="min-w-0 flex-1">{place.of(code)}</span>
            <input aria-label={`Price in ${place.of(code)}`} type="number" min={1} step="0.01" className="field w-32 font-mono" value={amount || ""} onChange={(e) => change((d) => { d.fixed[code] = Number(e.target.value); })} /><span className="w-10 font-mono text-sm text-low">{regionFor(code).currency}</span>
            <button type="button" className="btn btn-small" onClick={() => change((d) => { delete d.fixed[code]; })}>Remove<span className="sr-only"> {place.of(code)}</span></button></li>
        ))}</ul>
        <div className="mt-3 flex max-w-md gap-3">
          <select aria-label="Country" className="field" value={country} onChange={(e) => setCountry(e.target.value)}>{COUNTRIES.map((code) => <option key={code} value={code}>{place.of(code)}</option>)}</select>
          <button type="button" className="btn whitespace-nowrap" disabled={country in p.fixed} onClick={() => change((d) => { const region = regionFor(country, zones); d.fixed[country] = priceIn({ ...baseOf(d), fixed: {} }, region, region.currency, FALLBACK_RATES, true); })}>Add country</button>
        </div>
      </div>
      <PricePreview product={p} zones={zones} />
    </div>
  );
}

const COUNTRIES = [...new Set([...Object.values(ZONES).flatMap((z) => z.countries), ..."BR MX ZA KE NG EG ID MY TH PH VN TR AR CL CO GH TZ UG MA UA KZ".split(" ")])].filter((c) => c !== "IN").sort((a, b) => place.of(a)!.localeCompare(place.of(b)!));
