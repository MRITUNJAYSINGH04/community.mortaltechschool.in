/* Prices made for one person. */
import "server-only";
import { query } from "./db.ts";
import type { Offer } from "./pricing.ts";

/** Prices made for one person. They see and pay them when signed in with that email. */
export type SavedOffer = Offer & { id: string; email: string; productId: string; product: string; slug: string; hidden: boolean; bought: boolean };
const OFFER = `select f.id, f.email, f.percent, f.amount::float8 as amount, f.currency, f.product_id as "productId", p.title as product, p.slug, p.hidden,
  exists (select 1 from orders o where o.email = f.email and (o.product_id = f.product_id or o.bump_id = f.product_id) and o.status = 'paid' and o.created_at > f.created_at) as bought from offers f join products p on p.id = f.product_id`;

export const listOffers = () => query<SavedOffer>(`${OFFER} order by f.created_at desc limit 200`);
export const getOffer = async (id: string) => (await query<SavedOffer>(`${OFFER} where f.id = $1`, [id]))[0] ?? null;
/** By product. Empty for someone who isn't signed in. */
export const offersFor = async (email: string | null | undefined): Promise<Record<string, Offer>> =>
  email ? Object.fromEntries((await query<Offer & { id: string }>("select product_id as id, percent, amount::float8 as amount, currency from offers where email = $1", [email])).map(({ id, ...offer }) => [id, offer])) : {};
/** A new price for the same person and product replaces the old one, and its link keeps working. */
export const saveOffer = async (email: string, productId: string, o: Offer) =>
  (await query<{ id: string }>("insert into offers (email, product_id, percent, amount, currency) values ($1,$2,$3,$4,$5) on conflict (email, product_id) do update set percent = excluded.percent, amount = excluded.amount, currency = excluded.currency, created_at = now() returning id", [email, productId, o.percent, o.amount, o.currency]))[0]!.id;
export const removeOffer = async (id: string) => (await query<{ email: string }>("delete from offers where id = $1 returning email", [id]))[0]?.email;
