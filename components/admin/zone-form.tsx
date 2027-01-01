/* Admin: how much more or less each part of the world pays. */
"use client";

import { useState } from "react";
import { format, priceIn, regionFor, ZONES, type Rates, type ZoneId, type Zones } from "@/lib/pricing";
import { Note } from "./note";
import { useAct } from "./use-act";

const place = new Intl.DisplayNames("en", { type: "region" });

export function ZoneForm({ saved, rates, auto, all }: { saved: Zones; rates: Rates; auto: number; all: number }) {
  const [zones, setZones] = useState(saved);
  const [price, setPrice] = useState(400);
  const { act, busy, note } = useAct();
  const ids = Object.keys(ZONES) as ZoneId[];
  return (
    <section className="panel p-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4"><h2 className="text-lg">Prices around the world</h2><label className="flex items-center gap-3 text-sm text-muted">Try a price in India<span className="flex items-center gap-1.5">₹<input type="number" min={1} className="field w-28 font-mono" value={price || ""} onChange={(e) => setPrice(Number(e.target.value))} /></span></label></div>
      <ul className="divide-y divide-line">{ids.map((id) => {
        const zone = ZONES[id], region = regionFor(zone.sample, zones), amount = price > 0 && zones[id] > 0 ? priceIn({ INR: price, USD: 0, ppp: null, auto: true, fixed: {} }, region, region.currency, rates) : 0;
        return (
          <li key={id} className="grid items-center gap-x-6 gap-y-2 py-3.5 sm:grid-cols-[minmax(0,1fr)_11rem_12rem]">
            <span className="min-w-0"><span className="block font-semibold">{zone.name}</span>{zone.countries.length > 0 && <span suppressHydrationWarning className="block text-sm text-low">{zone.countries.slice(0, 6).map((c) => place.of(c)).join(", ")}{zone.countries.length > 6 && ` and ${zone.countries.length - 6} more`}</span>}</span>
            <label className="flex items-center gap-2 text-sm text-muted">Times<input aria-label={`${zone.name}: times the Indian price`} type="number" min={0.2} max={20} step={0.1} className="field w-24 font-mono" value={zones[id] || ""} onChange={(e) => setZones({ ...zones, [id]: Number(e.target.value) })} /></label>
            <span suppressHydrationWarning className="text-sm text-muted">{amount ? <><span suppressHydrationWarning className="font-mono text-base text-ink">{format(amount, region.currency)}</span> in {place.of(zone.sample)}<span className="block text-low">about ₹{Math.round((amount / rates[region.currency]!) * rates.INR!).toLocaleString("en-IN")}</span></> : ""}</span>
          </li>
        );
      })}</ul>
      <div className="mt-5 flex flex-wrap items-center gap-4"><button type="button" className="btn btn-main" disabled={busy} onClick={() => act("/api/admin/pricing", zones, "PUT", "Saved. New visitors see these prices now.")}>Save</button><Note note={note} /></div>
      <p className="mt-5 border-t border-line pt-4 text-sm text-muted">{auto === all ? "Every paid product uses these numbers." : <>{auto} of {all} paid products use these numbers. The others have their own dollar price. <button type="button" className="link text-ink" disabled={busy} onClick={() => confirm("Use these numbers for every paid product? Their own dollar prices will no longer be used.") && act("/api/admin/pricing", {}, "POST", "Every product uses these numbers now.")}>Use them for all</button></>}</p>
    </section>
  );
}
