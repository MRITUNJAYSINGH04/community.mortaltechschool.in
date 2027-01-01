/* Shows each price in the visitor's money, with their own price or coupon taken off. The server works it out again before anyone pays. */
"use client";

import { createContext, useContext, useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { isFree, type Product } from "@/lib/catalog";
import { send } from "@/lib/send";
import { DEFAULT_ZONES, format, lessPercent, offerPrice, priceIn, regionFor, type Offer, type Rates, type Region, type Zones } from "@/lib/pricing";

export type Coupon = { code: string; percent: number };
type Pricing = {
  region: Region; currency: string; onSale: string[]; me: string | null; buyer: Buyer; offers: Record<string, Offer>;
  /** What this person pays, with their own price or their coupon already taken off. `usual` is the price before any of that. */
  price: (product: Product, currency?: string, usual?: boolean, coupon?: Coupon | null) => number;
  coupons: Record<string, Coupon>; setCoupon: (product: Product, coupon: Coupon | null) => void;
  /** Checks a code and takes it off the price. Gives back the coupon, or why it didn't work. */
  tryCode: (product: Product, code: string) => Promise<Coupon | string>;
};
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
  const [region, setRegion] = useState(props.region), [coupons, setCoupons] = useState<Record<string, Coupon>>({});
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
  const setCoupon = (product: Product, coupon: Coupon | null) => setCoupons((all) => ({ ...Object.fromEntries(Object.entries(all).filter(([id]) => id !== product.id)), ...(coupon && { [product.id]: coupon }) }));
  const value: Pricing = {
    offers,
    region, currency, onSale: props.onSale, me: props.me ?? null, buyer: props.buyer ?? { name: "", phone: "" },
    price: (product, code = currency, usual = false, coupon = coupons[product.id]) => {
      const amount = priceIn(product.price, region, code, props.rates, usual), offer = offers[product.id];
      return usual ? amount : offer ? offerPrice(offer, amount, code, props.rates) : coupon ? lessPercent(amount, coupon.percent, code) : amount;
    },
    coupons, setCoupon,
    tryCode: async (product, code) => {
      const reply = await send<Coupon>("/api/coupons", { code: code.trim().slice(0, 40), product: product.slug });
      if (!reply.ok) return reply.message;
      setCoupon(product, reply.data);
      return reply.data;
    },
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

/** Sits right under the button: a coupon changes the price on the page itself, so the button can go straight to payment. Also shows a product's own refund words and terms, where it has them. */
export function UnderButton({ product }: { product: Product }) {
  const { coupons, setCoupon, tryCode, offers, onSale } = usePricing();
  const [open, setOpen] = useState(false), [code, setCode] = useState(""), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  const coupon = coupons[product.id], works = onSale.includes(product.slug) && !isFree(product) && !offers[product.id];

  async function check(text: string) {
    if (!text.trim() || busy) return;
    setBusy(true);
    const found = await tryCode(product, text);
    setBusy(false);
    setNote(typeof found === "string" ? found : "");
    if (typeof found !== "string") setOpen(false);
  }
  /** A shared link such as ?code=LAUNCH20 puts the code in by itself. */
  const fromLink = useEffectEvent(() => { const shared = new URLSearchParams(location.search).get("code"); if (shared && works && !coupon) void tryCode(product, shared); });
  useEffect(() => { const soon = setTimeout(fromLink); return () => clearTimeout(soon); }, []);

  return (
    <>
      {works && (coupon ? (
        <p role="status" className="flex min-h-11 items-center justify-between gap-3 border border-dashed border-ok px-3 text-sm"><span className="text-ok"><strong className="font-mono">{coupon.code}</strong>: {coupon.percent}% off</span><button type="button" className="link" onClick={() => setCoupon(product, null)}>Remove</button></p>
      ) : !open ? <button type="button" className="btn w-full" onClick={() => setOpen(true)}>Have a coupon code?</button> : (
        <form onSubmit={(e) => { e.preventDefault(); void check(code); }}>
          <div className="flex gap-2"><input aria-label="Coupon code" placeholder="Coupon code" className="field min-w-0 font-mono uppercase placeholder:normal-case" maxLength={40} value={code} autoFocus onChange={(e) => { setCode(e.target.value); setNote(""); }} /><button className="btn" disabled={busy}>{busy ? "Checking…" : "Apply"}</button></div>
          <p role="status" className="text-sm text-warn not-empty:mt-1.5">{note}</p>
        </form>
      ))}
      {([["Refund policy for this", product.page.refund], ["Terms for this", product.page.terms]] as const).map(([name, text]) => text && <details key={name} className="mt-3 text-sm text-muted"><summary className="cursor-pointer">{name}</summary><p className="mt-2 whitespace-pre-line">{text}</p></details>)}
    </>
  );
}
