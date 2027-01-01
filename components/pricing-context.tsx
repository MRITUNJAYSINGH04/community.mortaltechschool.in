"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { isFree, type Product } from "@/lib/catalog";
import { DEFAULT_ZONES, format, offerPrice, priceIn, regionFor, type Offer, type Rates, type Region, type Zones } from "@/lib/pricing";

type Pricing = { region: Region; currency: string; price: (product: Product, currency?: string, usual?: boolean) => number; onSale: string[]; me: string | null; buyer: Buyer; offers: Record<string, Offer> };
/** What we already know about someone who is signed in, so the checkout doesn't ask again. */
export type Buyer = { name: string; phone: string };

const Context = createContext<Pricing | null>(null);
export const usePricing = () => useContext(Context)!;

const remember = (name: string, value: string, days: number) => { document.cookie = `${name}=${value}; path=/; max-age=${days * 86_400}; samesite=lax`; };

/** Only runs where the host gives us no country, such as a local copy. Asks at most once a day. */
async function lookUpCountry(): Promise<string | null> {
  const checked = Number(localStorage.getItem("mts_country_checked"));
  if (checked && Date.now() - checked < 86_400_000) return null;
  localStorage.setItem("mts_country_checked", String(Date.now()));
  for (const url of ["https://ipapi.co/json/", "https://ipwho.is/?fields=country_code"]) {
    try {
      const reply = await fetch(url, { signal: AbortSignal.timeout(3000) });
      const code = ((await reply.json()) as { country_code?: string }).country_code;
      if (reply.ok && regionFor(code).country) return code!;
    } catch { /* blocked, slow or rate-limited: try the next one, then stay on US dollars */ }
  }
  return null;
}

export function PricingProvider(props: { region: Region; rates: Rates; zones?: Zones; onSale: string[]; me?: string | null; buyer?: Buyer; offers?: Record<string, Offer>; children: ReactNode }) {
  const [region, setRegion] = useState(props.region);
  const { currency } = region, zones = props.zones ?? DEFAULT_ZONES;

  useEffect(() => {
    if (props.region.country) return;
    lookUpCountry().then((code) => {
      if (!code) return;
      remember("mts_country", code, 1);
      setRegion(regionFor(code, zones));
    }, () => { /* storage is blocked: prices still work in dollars */ });
  }, [props.region.country, zones]);

  const offers = props.offers ?? {};
  const value: Pricing = {
    offers,
    region, currency, onSale: props.onSale, me: props.me ?? null, buyer: props.buyer ?? { name: "", phone: "" },
    price: (product, code = currency, usual = false) => { const amount = priceIn(product.price, region, code, props.rates, usual), offer = offers[product.id]; return offer && !usual ? offerPrice(offer, amount, code, props.rates) : amount; },
  };
  return <Context value={value}>{props.children}</Context>;
}

const off = (now: number, usual: number) => Math.round((1 - now / usual) * 100);

/** Always the exact price. A new key replays the short fade if the country is found after the page has loaded. */
export function Price({ product, className = "" }: { product: Product; className?: string }) {
  const { price, currency, offers } = usePricing();
  const now = price(product), usual = price(product, currency, true);
  if (isFree(product)) return <span className={`font-display ${className}`}>Free</span>;
  return (
    <span key={currency} className={`fade inline-flex flex-wrap items-baseline gap-x-2.5 font-mono tabular-nums tracking-[-0.03em] ${className}`}>
      {product.page.anyPrice && <span className="font-sans text-[0.62em] font-normal tracking-normal text-muted">From</span>}
      {usual > now ? <><span className="text-ai"><span className="sr-only">Sale price </span>{format(now, currency)}</span><s className="text-[0.62em] font-normal text-low"><span className="sr-only">Usual price </span>{format(usual, currency)}</s>{now > 0 && off(now, usual) > 0 && <span className="font-sans text-[max(0.45em,0.8rem)] font-semibold tracking-normal text-ok">{off(now, usual)}% off</span>}</> : format(now, currency)}
      {offers[product.id] && usual > now && <span className="w-full font-sans text-sm font-normal tracking-normal text-ok">A price made for you</span>}
    </span>
  );
}

export function PaymentMethods() {
  const { currency, region } = usePricing();
  const rupees = currency === "INR";
  const methods = rupees && region.tier === "india" ? "UPI, cards, NetBanking or wallets" : "Visa, Mastercard or Amex";
  return (
    <p className="text-center text-[0.8rem] text-low">
      {methods}, secured by Razorpay. {rupees ? "The price shown is the total." : "No Indian GST is added. Your bank may charge a conversion fee."}
    </p>
  );
}
