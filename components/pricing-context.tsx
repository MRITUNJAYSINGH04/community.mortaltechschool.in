"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { isFree, type Product } from "@/lib/catalog";
import { CURRENCIES, format, isCurrency, priceIn, regionFor, type Rates, type Region } from "@/lib/pricing";

type Pricing = { region: Region; currency: string; setCurrency: (code: string) => void; price: (product: Product, currency?: string, usual?: boolean) => number; onSale: string[] };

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

export function PricingProvider(props: { region: Region; chosen: string | null; rates: Rates; onSale: string[]; children: ReactNode }) {
  const [region, setRegion] = useState(props.region);
  const [chosen, choose] = useState(props.chosen);
  const currency = chosen ?? region.currency;

  useEffect(() => {
    if (props.region.country) return;
    lookUpCountry().then((code) => {
      if (!code) return;
      remember("mts_country", code, 1);
      setRegion(regionFor(code));
    }, () => { /* storage is blocked: prices still work in dollars */ });
  }, [props.region.country]);

  const value: Pricing = {
    region, currency, onSale: props.onSale,
    price: (product, code = currency, usual = false) => priceIn(product.price, region.tier, code, props.rates, usual),
    setCurrency: (code) => { if (isCurrency(code)) { choose(code); remember("mts_currency", code, 365); } },
  };
  return <Context value={value}>{props.children}</Context>;
}

export function CurrencyPicker() {
  const { currency, setCurrency, region } = usePricing();
  const codes = [...new Set<string>([...CURRENCIES, region.currency, currency])];
  const symbol = (code: string) => format(0, code).replace(/[\d\s]/g, "");
  return (
    <label className="shrink-0">
      <span className="sr-only">Currency</span>
      <select value={currency} onChange={(event) => setCurrency(event.target.value)} className="h-10 rounded-lg border border-line bg-surface px-2.5 font-mono text-[0.85rem] font-medium transition-colors hover:border-edge">
        {codes.map((code) => <option key={code} value={code}>{symbol(code) === code ? code : `${code} ${symbol(code)}`}</option>)}
      </select>
    </label>
  );
}

/** Always the exact price. A new key replays the short fade when the currency changes. */
export function Price({ product, className = "" }: { product: Product; className?: string }) {
  const { price, currency } = usePricing();
  const now = price(product), usual = price(product, currency, true);
  if (isFree(product)) return <span className={`font-display ${className}`}>Free</span>;
  return (
    <span key={currency} className={`fade inline-flex flex-wrap items-baseline gap-x-2.5 font-mono tabular-nums tracking-[-0.03em] ${className}`}>
      {usual > now ? <><span className="text-ai"><span className="sr-only">Sale price </span>{format(now, currency)}</span><s className="text-[0.62em] font-normal text-low"><span className="sr-only">Usual price </span>{format(usual, currency)}</s></> : format(now, currency)}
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
