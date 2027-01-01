/* Prices in every country. */
import assert from "node:assert/strict";
import test from "node:test";
import { FALLBACK_RATES, format, isCurrency, priceIn, regionFor, tidy, toSubunits } from "../lib/pricing.ts";
import { PRODUCTS } from "../lib/seed.ts";

const bootcamp = { ...PRODUCTS.find((p) => p.slug === "bootcamp")!.price, auto: false, fixed: {} };

const india = regionFor("IN"), standard = regionFor("US"), ppp = regionFor("VN");
const own = <T extends { INR: number; USD: number; ppp: number | null }>(base: T) => ({ ...base, auto: false, fixed: {} });
const shape = (code: unknown) => { const { times, ...rest } = regionFor(code as string); assert.ok(times > 0); return rest; };

test("country decides the price tier and first currency", () => {
  assert.deepEqual(shape("IN"), { country: "IN", tier: "india", currency: "INR" });
  assert.deepEqual(shape("de"), { country: "DE", tier: "standard", currency: "EUR" });
  assert.deepEqual(shape("AE"), { country: "AE", tier: "standard", currency: "AED" });
  assert.deepEqual(shape("NP"), { country: "NP", tier: "ppp", currency: "NPR" });
  assert.deepEqual(shape("JP"), { country: "JP", tier: "standard", currency: "USD" }, "Razorpay doesn't take yen");
  for (const code of ["KR", "KW", "BH", "OM", "BR", "PL"]) assert.equal(regionFor(code).currency, "USD", code);
  assert.deepEqual(shape("VN"), { country: "VN", tier: "ppp", currency: "USD" });
  for (const bad of [null, undefined, "", "XX", "T1", "<script>"]) assert.deepEqual(shape(bad), { country: null, tier: "standard", currency: "USD" });
});

test("your own prices are used exactly", () => {
  assert.equal(priceIn(bootcamp, india, "INR"), 449);
  assert.equal(priceIn(bootcamp, standard, "USD"), 19);
  assert.equal(priceIn(bootcamp, ppp, "USD"), 7);
  assert.equal(priceIn({ ...bootcamp, ppp: null }, ppp, "USD"), 19, "no lower price set, so the normal one applies");
});

test("every price is close to the real conversion and can be charged", () => {
  for (const p of PRODUCTS.filter((x) => x.price.USD > 0)) for (const tier of ["india", "standard", "ppp"] as const) for (const currency of Object.keys(FALLBACK_RATES)) {
    const price = priceIn(own(p.price), { india, standard, ppp }[tier], currency);
    const usd = tier === "india" ? p.price.INR / FALLBACK_RATES.INR! : tier === "ppp" ? p.price.ppp! : p.price.USD;
    const exact = usd * FALLBACK_RATES[currency]!;
    assert.ok(price / exact > 0.75 && price / exact < 1.3, `${p.slug} ${tier} ${currency}: ${price} for ${exact.toFixed(2)}`);
    assert.ok(Number.isSafeInteger(toSubunits(price, currency)) && toSubunits(price, currency) > 0);
  }
});

test("no currency is a way to a cheaper price", () => {
  for (const currency of ["INR", "USD", "EUR", "GBP", "AED", "SGD", "CAD", "AUD"]) assert.ok(priceIn(bootcamp, standard, currency) / FALLBACK_RATES[currency]! > 16, currency);
});

test("rounding, smallest units and formatting", () => {
  assert.equal(tidy(27.2, "EUR"), 27);
  assert.equal(tidy(23.6, "GBP"), 24);
  assert.equal(tidy(28.43, "USD"), 29);
  assert.equal(tidy(1012, "INR"), 999);
  assert.equal(tidy(1.59, "USD"), 1.49);
  assert.deepEqual([toSubunits(449, "INR"), toSubunits(19, "USD"), toSubunits(3299, "JPY"), toSubunits(6.237, "KWD")], [44900, 1900, 3299, 6240]);
  assert.deepEqual([format(999, "INR"), format(29, "USD"), format(27, "CAD"), format(29, "AUD"), format(24, "SGD"), format(1.49, "USD")], ["₹999", "$29", "C$27", "A$29", "S$24", "$1.49"]);
  assert.match(format(70, "AED"), /^AED\s70$/);
  for (const bad of ["XXX", "inr", "__proto__", "constructor", 5, null]) assert.equal(isCurrency(bad), false);
});

test("sale prices replace the usual one everywhere, and free is free in every currency", () => {
  const base = { INR: 449, USD: 19, ppp: 7, saleINR: 299, saleUSD: 5, auto: false, fixed: {} };
  assert.deepEqual([priceIn(base, india, "INR"), priceIn(base, standard, "USD"), priceIn(base, ppp, "USD")], [299, 5, 5]);
  assert.deepEqual([priceIn(base, india, "INR", undefined, true), priceIn(base, ppp, "USD", undefined, true)], [449, 7]);
  for (const currency of ["INR", "USD", "EUR", "JPY", "KWD"]) assert.equal(priceIn(own({ INR: 0, USD: 0, ppp: null }), standard, currency), 0);
});

test("automatic prices follow the Indian price and the part of the world", () => {
  const base = { INR: 400, USD: 0, ppp: null, auto: true, fixed: {} as Record<string, number> };
  const inr = (code: string) => { const r = regionFor(code); return (priceIn(base, r, r.currency) / FALLBACK_RATES[r.currency]!) * FALLBACK_RATES.INR!; };
  assert.equal(inr("IN"), 400);
  assert.ok(inr("US") > 1250 && inr("US") < 1650, `United States: ${inr("US")}`);
  assert.ok(inr("DE") > 1400 && inr("DE") < 1850, `Germany: ${inr("DE")}`);
  assert.ok(inr("DE") > inr("US") * 0.95 && inr("NP") < inr("US"));
  const fixed = { ...base, fixed: { US: 12 } };
  assert.equal(priceIn(fixed, regionFor("US"), "USD"), 12);
  const us = regionFor("US", { north: 2, europe: 4, gulf: 3, pacific: 3, near: 1, rest: 2 });
  assert.ok(priceIn(base, us, "USD") < priceIn(base, regionFor("US"), "USD"), "the admin's own numbers are used");
});
