/* Payment links at /pay/... */
import "server-only";
import { query } from "./db.ts";
import { SUBUNITS } from "./pricing.ts";

/** A page that takes a payment for anything, at /pay/its-name. Without an amount, the payer types one. */
export type PayLink = {
  id: string; slug: string; title: string; about: string; amount: number | null; currency: string; payer: { name?: string; email?: string; phone?: string };
  askPhone: boolean; maxUses: number | null; expiresAt: string | null; thanks: { text?: string; link?: string }; active: boolean; paid: number; total: number;
};
export type PayLinkInput = Omit<PayLink, "id" | "paid" | "total" | "active"> & { id: string | null };
const LINK = `select l.id, l.slug, l.title, l.about, l.amount::float8 as amount, l.currency, l.payer, l.ask_phone as "askPhone", l.max_uses as "maxUses", l.expires_at as "expiresAt", l.thanks, l.active,
  (select count(*)::int from orders o where o.link_id = l.id and o.status = 'paid') as paid, coalesce((select sum(o.amount::numeric / ${SUBUNITS})::float8 from orders o where o.link_id = l.id and o.status = 'paid'), 0) as total from pay_links l`;

export const listPayLinks = () => query<PayLink>(`${LINK} order by l.created_at desc limit 300`);
export const getPayLink = async (slug: string) => (await query<PayLink>(`${LINK} where l.slug = $1`, [slug]))[0] ?? null;
/** Why a link takes no more money, or an empty text while it does. */
export const closedWhy = (l: PayLink) => (!l.active ? "This payment link was turned off." : l.expiresAt && new Date(l.expiresAt) < new Date() ? "This payment link has ended." : l.maxUses !== null && l.paid >= l.maxUses ? "This has already been paid." : "");

export async function savePayLink(l: PayLinkInput): Promise<boolean> {
  const values = [l.slug, l.title, l.about, l.amount, l.currency, JSON.stringify(l.payer), l.askPhone, l.maxUses, l.expiresAt, JSON.stringify(l.thanks)];
  const rows = l.id
    ? await query("update pay_links set slug=$1, title=$2, about=$3, amount=$4, currency=$5, payer=$6::jsonb, ask_phone=$7, max_uses=$8, expires_at=$9, thanks=$10::jsonb where id = $11 and not exists (select 1 from pay_links where slug = $1 and id <> $11) returning id", [...values, l.id])
    : await query("insert into pay_links (slug, title, about, amount, currency, payer, ask_phone, max_uses, expires_at, thanks) values ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10::jsonb) on conflict (slug) do nothing returning id", values);
  return rows.length > 0;
}
export const setPayLink = (id: string, active: boolean) => query("update pay_links set active = $2 where id = $1", [id, active]);
/** Payments already made stay under Orders. */
export const removePayLink = async (id: string) => (await query<{ title: string }>("delete from pay_links where id = $1 returning title", [id]))[0];

/** For a link that takes a fixed number of payments: whether other people who are paying right now would use up what is left. */
export const linkIsTaken = async (l: PayLink, payer: string) =>
  l.maxUses !== null && l.paid + (await query<{ n: number }>("select count(distinct email)::int as n from orders where link_id = $1 and status = 'created' and email <> $2 and created_at > now() - interval '15 minutes'", [l.id, payer]))[0]!.n >= l.maxUses;

export const saveLinkOrder = (o: { id: string; linkId: string; title: string; email: string; name: string; phone: string; amount: number; currency: string; country: string | null }) =>
  query("insert into orders (id, link_id, title, email, name, phone, amount, currency, country) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)", [o.id, o.linkId, o.title, o.email, o.name, o.phone, o.amount, o.currency, o.country]);
