/* All the sums about prices: countries, currencies, exchange rates, sales and discounts. Used on the server and in the browser, so both agree. */
import type { BasePrice } from "./catalog.ts";

/**
 * One set of rules, used by both the page and the server, so the price a visitor sees is the price we charge.
 * The visitor's country decides both the tier and the currency. There is no switcher.
 */
export type Tier = "india" | "standard" | "ppp";
export type Rates = Record<string, number>; // units of a currency per 1 USD
/** `times` is how many times the Indian price people there pay, before converting it. */
export type Region = { country: string | null; tier: Tier; currency: string; times: number };

/** Groups of countries that share a multiplier. The admin sets the numbers. */
export type ZoneId = "north" | "europe" | "gulf" | "pacific" | "near" | "rest";
export type Zones = Record<ZoneId, number>;
export const DEFAULT_ZONES: Zones = { north: 3.6, europe: 4, gulf: 3.6, pacific: 3.6, near: 1.2, rest: 2 };

/** Every currency we price in, with a fallback rate for when the live feed is down (30 December 2026). */
export const FALLBACK_RATES: Rates = {
  USD: 1, INR: 93.63, EUR: 0.939, GBP: 0.784, AED: 3.6725, SGD: 1.3, CAD: 1.439, AUD: 1.538, NZD: 1.864, CHF: 0.867,
  SEK: 10.55, NOK: 9.99, DKK: 7.01, JPY: 162.7, KRW: 1331, MYR: 4.16, THB: 33.99, PHP: 64.33, ZAR: 17.88, KES: 130.1,
  BRL: 5.68, MXN: 19.9, SAR: 3.75, QAR: 3.64, KWD: 0.312, BHD: 0.376, OMR: 0.384, HKD: 7.84, PLN: 4.17, CZK: 23.04,
  IDR: 18498, NGN: 1388, EGP: 53.4, HUF: 343, ILS: 3.32, BDT: 125.3, LKR: 333.9, NPR: 149.8, PKR: 276.5,
};

const EURO = "AT BE BG CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK".split(" ");
/**
 * Countries we price in their own money. Only currencies on Razorpay's international list are here (checked 31 December 2026).
 * It leaves out JPY, KRW, KWD, BHD, OMR, BRL and PLN, so those countries see US dollars, like any country that isn't listed.
 */
const LOCAL: Record<string, string> = {
  IN: "INR", US: "USD", GB: "GBP", AE: "AED", SG: "SGD", CA: "CAD", AU: "AUD", NZ: "NZD", CH: "CHF", SE: "SEK", NO: "NOK",
  DK: "DKK", MY: "MYR", TH: "THB", PH: "PHP", ZA: "ZAR", KE: "KES", MX: "MXN", SA: "SAR",
  QA: "QAR", HK: "HKD", CZ: "CZK", IL: "ILS", ID: "IDR", NG: "NGN", EG: "EGP", HU: "HUF", BD: "BDT", LK: "LKR", NP: "NPR", PK: "PKR",
};
const FULL_PRICE = new Set([...EURO, ..."US CA GB AU NZ CH SE NO DK IS SG JP KR HK TW AE QA SA KW BH OM IL CZ PL HU".split(" ")]);

export const ZONES: Record<ZoneId, { name: string; sample: string; countries: string[] }> = {
  north: { name: "USA and Canada", sample: "US", countries: ["US", "CA"] },
  europe: { name: "Europe and the UK", sample: "DE", countries: [...EURO, ..."GB CH SE NO DK IS LI MC CZ PL HU".split(" ")] },
  gulf: { name: "Gulf countries", sample: "AE", countries: "AE QA SA KW BH OM".split(" ") },
  pacific: { name: "Australia, Singapore, Japan", sample: "AU", countries: "AU NZ SG JP KR HK TW IL".split(" ") },
  near: { name: "Nepal, Bangladesh, Sri Lanka, Pakistan", sample: "NP", countries: "NP BD LK PK BT MV AF MM".split(" ") },
  rest: { name: "Everywhere else", sample: "BR", countries: [] },
};
export const zoneOf = (country: string): ZoneId => (Object.keys(ZONES) as ZoneId[]).find((id) => ZONES[id].countries.includes(country)) ?? "rest";

export function regionFor(country: string | null | undefined, zones: Zones = DEFAULT_ZONES): Region {
  const code = country?.trim().toUpperCase() ?? "";
  if (!/^[A-Z]{2}$/.test(code) || code === "XX" || code === "T1") return { country: null, tier: "standard", currency: "USD", times: zones.north };
  const currency = EURO.includes(code) ? "EUR" : (LOCAL[code] ?? "USD");
  return { country: code, tier: code === "IN" ? "india" : FULL_PRICE.has(code) ? "standard" : "ppp", currency, times: code === "IN" ? 1 : zones[zoneOf(code)] };
}

export const isCurrency = (code: unknown): code is string => typeof code === "string" && Object.hasOwn(FALLBACK_RATES, code);

/** Digits after the decimal point, which also decides the smallest unit Razorpay expects. */
export const decimals = (currency: string) =>
  ["JPY", "KRW"].includes(currency) ? 0 : ["KWD", "BHD", "OMR"].includes(currency) ? 3 : 2;

/** The same rule in SQL. Orders hold the smallest unit of their currency, as Razorpay does; dividing by this gives whole units. `o` is the orders table. */
export const SUBUNITS = "(case when o.currency in ('JPY', 'KRW') then 1 when o.currency in ('KWD', 'BHD', 'OMR') then 1000 else 100 end)";

/** 26.4 -> 27, 71.3 -> 70, 1778.9 -> 1799. Rounds a converted amount to one that looks chosen. */
export function tidy(amount: number, currency: string): number {
  const places = decimals(currency);
  if (amount < 5 && places > 0) return places === 3 ? Math.max(0.5, Math.round(amount * 2) / 2) : Math.max(0.99, Math.round(amount * 2) / 2 - 0.01);
  if (amount < 14) return Math.max(1, Math.round(amount));
  if (amount < 100) return nearest(amount, [0, 4, 5, 7, 9], 10);
  if (amount < 1000) return nearest(amount, [49, 79, 99, 19, 29], 100);
  const step = 10 ** (Math.floor(Math.log10(amount)) - 1);
  return Math.round(amount / step) * step - 1;
}

/** The closest number that ends in one of these. */
function nearest(amount: number, endings: number[], size: number): number {
  const base = Math.floor(amount / size) * size;
  const options = [base - size, base, base + size].flatMap((start) => endings.map((ending) => start + ending));
  return options.reduce((best, option) => (Math.abs(option - amount) < Math.abs(best - amount) ? option : best));
}

/** The price to charge. With `usual`, the price before any sale. */
export function priceIn(base: BasePrice, { tier, country, currency: local, times }: Region, currency: string, rates: Rates = FALLBACK_RATES, usual = false): number {
  if (base.INR === 0 && base.USD === 0) return 0;
  const cut = usual ? 1 : (base.saleINR ?? base.INR) / base.INR, per = (code: string) => rates[code] ?? FALLBACK_RATES[code] ?? 1;
  const fixed = country && tier !== "india" ? base.fixed?.[country] : undefined;
  if (fixed) return currency === local ? (cut === 1 ? fixed : tidy(fixed * cut, currency)) : tidy(((fixed * cut) / per(local)) * per(currency), currency);
  const zone = tier === "india" ? 0 : base.auto ? (base.zones?.[country ? zoneOf(country) : "north"] ?? 0) : 0;
  if (zone) return tidy((zone / (usual ? (base.saleINR ?? base.INR) / base.INR : 1) / per("INR")) * per(currency), currency);
  if (base.auto && !(tier === "india" && currency === "INR")) return tidy(((base.INR * cut) / per("INR")) * times * per(currency), currency);
  const inrPrice = usual ? base.INR : (base.saleINR ?? base.INR);
  const full = usual ? base.USD : (base.saleUSD ?? base.USD);
  const usdPrice = tier === "ppp" ? Math.min(base.ppp ?? full, full) : full;
  if (tier === "india" ? currency === "INR" : currency === "USD") return tier === "india" ? inrPrice : usdPrice;
  return tidy((tier === "india" ? inrPrice / per("INR") : usdPrice) * per(currency), currency);
}

/** A price with a code taken off. Never below what Razorpay can charge. */
export function lessPercent(price: number, percent: number, currency: string): number {
  if (!percent) return price;
  const places = Math.min(2, Number.isInteger(price) && price >= 5 ? 0 : decimals(currency)), size = 10 ** places;
  return Math.max(1, Math.round((price * (100 - percent) * size) / 100) / size);
}

/** A price for one person: a percent off, or an amount of its own, which can also be higher than usual. */
export type Offer = { percent: number | null; amount: number | null; currency: string };
export function offerPrice(offer: Offer, usual: number, currency: string, rates: Rates = FALLBACK_RATES): number {
  if (offer.percent) return lessPercent(usual, offer.percent, currency);
  const amount = offer.amount ?? usual;
  return offer.currency === currency || offer.amount === null ? amount : convert(amount, offer.currency, currency, rates);
}
export const convert = (amount: number, from: string, to: string, rates: Rates = FALLBACK_RATES) => (from === to ? amount : tidy((amount / (rates[from] ?? FALLBACK_RATES[from] ?? 1)) * (rates[to] ?? FALLBACK_RATES[to] ?? 1), to));
/** Adding 0.1 and 0.2 should give 0.3. */
export const plus = (a: number, b: number) => Math.round((a + b) * 1000) / 1000;
/** The currencies Razorpay takes, the usual ones first. */
export const CURRENCIES = [...new Set(["INR", "USD", "EUR", "GBP", "AED", ...Object.values(LOCAL)])];

/** 449 INR -> 44900, 2435 JPY -> 2435, 6.5 KWD -> 6500 (Razorpay wants the last digit of three-decimal currencies to be 0). */
export function toSubunits(amount: number, currency: string): number {
  const places = decimals(currency);
  return places === 3 ? Math.round(amount * 100) * 10 : Math.round(amount * 10 ** places);
}

export function format(amount: number, currency: string): string {
  const whole = Number.isInteger(amount);
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en", {
    style: "currency",
    currency,
    // NPR, PKR and LKR all shorten to "Rs", so those show their code instead.
    currencyDisplay: ["NPR", "PKR", "LKR"].includes(currency) ? "code" : ["AUD", "CAD", "SGD"].includes(currency) ? "symbol" : "narrowSymbol",
    minimumFractionDigits: whole ? 0 : Math.min(2, decimals(currency)),
    maximumFractionDigits: whole ? 0 : Math.min(2, decimals(currency)),
  }).format(amount).replace(/^SGD\s?/, "S$").replace(/^CA\$/, "C$");
}
