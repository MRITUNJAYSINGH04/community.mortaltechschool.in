/* The visitor's country, exchange rates and the catalogue, each kept for a while so pages stay fast. */
import "server-only";
import { unstable_cache } from "next/cache";
import { cookies, headers } from "next/headers";
import { isFree, isPreorder, PASS_PERCENT, type Product } from "./catalog.ts";
import { DEFAULT_ZONES, FALLBACK_RATES, regionFor, type Rates, type Region, type Zones } from "./pricing.ts";
import { readSetting } from "./settings.ts";
import { paymentsReady } from "./razorpay.ts";
import { PRODUCTS } from "./seed.ts";
import { catalogFromSheet } from "./sheet-fallback.ts";
import { countPeople, listProducts, listPulse } from "./store.ts";

export const ZONES_TAG = "zones";
const savedZones = unstable_cache(() => readSetting<Partial<Zones>>("zones"), ["zones"], { tags: [ZONES_TAG], revalidate: 3600 });
/** How much more, or less, people pay in each part of the world. */
export const getZones = async (): Promise<Zones> => ({ ...DEFAULT_ZONES, ...(await savedZones().catch(() => null)) });

/** Vercel overwrites its own header, so it cannot be faked there. The cookie is only used where no host tells us the country. */
export async function getRegion(): Promise<Region> {
  const [head, jar, zones] = await Promise.all([headers(), cookies(), getZones()]);
  return regionFor(head.get("x-vercel-ip-country") ?? head.get("cf-ipcountry") ?? jar.get("mts_country")?.value, zones);
}

/** The visitor's city, when the host tells us. Only used to say where something happened, never who. */
export const cityOf = (request: Request) => {
  const city = request.headers.get("x-vercel-ip-city") ?? "";
  try { return decodeURIComponent(city).slice(0, 60); } catch { return ""; }
};

/** Live rates, kept for 12 hours. A rate that is missing or far from what we expect is replaced by our own. */
export async function getRates(): Promise<Rates> {
  try {
    // Public domain data, so the site doesn't have to name its source.
    const reply = await fetch("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json", { next: { revalidate: 43_200 }, signal: AbortSignal.timeout(2500) });
    const live = ((await reply.json()) as { usd?: Record<string, unknown> }).usd ?? {};
    return Object.fromEntries(
      Object.entries(FALLBACK_RATES).map(([code, usual]) => {
        const rate = live[code.toLowerCase()];
        return [code, typeof rate === "number" && rate > usual / 2 && rate < usual * 2 ? rate : usual];
      }),
    );
  } catch {
    return FALLBACK_RATES;
  }
}

/** The original catalogue, shown only while the database can't be reached. Nothing in it is marked ready, so nothing is on sale. */
const SAMPLE: Product[] = PRODUCTS.filter((p) => p.slug === "ethical-hacking-masterclass").map((p) => ({
  ...p,
  id: p.slug, format: p.kind === "toolkit" ? "vault" : null, waitlist: p.waitlist ?? false, formerly: p.formerly ?? "", thumbnail: "", needs: p.needs ?? [], includes: [], lessonsReady: 0, files: 0, links: 0, guides: 0, ready: false, passPercent: PASS_PERCENT, featured: false, presell: false, hidden: false, page: {}, oldSlugs: [],
  modules: p.modules.map((m, i) => ({ title: m.title, handsOn: m.handsOn ?? p.handsOn?.includes(i) ?? false, lessons: m.lessons.map((l) => ({ id: "", title: typeof l === "string" ? l : l.title, kind: typeof l === "string" ? "video" : l.kind, part: "", seconds: null, ready: false, preview: false })) })),
  lessons: p.modules.reduce((n, m) => n + m.lessons.length, 0),
}));

/** The public catalogue. Cached so that visitors do not keep the free database awake; saving in the admin panel clears it. */
export const CATALOG_TAG = "catalog";
const cached = unstable_cache(listProducts, ["catalog-v10"], { tags: [CATALOG_TAG], revalidate: 3600 });

export async function getCatalog(): Promise<Product[]> {
  try {
    return (await cached()).filter((p) => !p.hidden);
  } catch (error) {
    console.error("The catalogue could not be loaded:", (error as Error).message);
    return catalogFromSheet().catch(() => SAMPLE); // visitors can still read about the courses, but nothing can be bought
  }
}

/** Anything published, including what only has a payment page. Null if there is nothing by that name, or the database can't be reached. */
/** The address a product moved to, when someone opens one it had before. */
export const movedTo = async (slug: string): Promise<string | null> => (await cached().catch(() => [])).find((p) => p.oldSlugs.includes(slug))?.slug ?? null;
export const getSellable = async (slug: string): Promise<Product | null> => (await cached().catch(() => [])).find((p) => p.slug === slug) ?? null;

/** The same by ID, for the add-on a product offers at checkout. */
export const getById = async (id: string): Promise<Product | null> => (await cached().catch(() => [])).find((p) => p.id === id) ?? null;
/** What is offered next to a product at checkout, if it can really be sold on its own. */
export async function bumpOf(product: Product): Promise<Product | null> {
  const found = product.page.bump ? await getById(product.page.bump.id) : null;
  return found && found.id !== product.id && !isFree(found) && canSell(found) ? found : null;
}

export type Counters = { learners: number; lessonsDone: number; certificates: number };
const counted = unstable_cache(countPeople, ["counters"], { revalidate: 300 });

/** Real totals, a few minutes old at most. Null if they can't be read, so the page leaves them out instead of guessing. */
export const getCounters = (): Promise<Counters | null> => counted().catch(() => null);

const recent = unstable_cache(listPulse, ["pulse"], { revalidate: 60 });
/** Real activity from the last week, without names. Empty if there is none or it can't be read. */
export const getPulse = () => recent().catch(() => []);

/** We take money for what we can hand over, and for pre-orders, which say so before anyone pays. */
export const canSell = (product: Product) => (isFree(product) ? product.ready : (product.ready || isPreorder(product)) && paymentsReady());
