/* Discount codes. */
import "server-only";
import { query } from "./db.ts";

export type Coupon = { code: string; percent: number; product_id: string | null; product: string | null; max_uses: number | null; uses: number; expires_at: Date | null; active: boolean };
const USES = "(select count(*)::int from orders o where o.coupon = c.code and o.status = 'paid')";

export const listCoupons = () =>
  query<Coupon>(`select c.code, c.percent, c.product_id, p.title as product, c.max_uses, ${USES} as uses, c.expires_at, c.active from coupons c left join products p on p.id = c.product_id order by c.created_at desc`);

/** The percent a code takes off this product, or null if it doesn't work here. Paid orders count towards its limit, and so do other people who are paying right now. */
export const couponFor = async (code: string, productId: string, buyer = "") =>
  (await query<{ code: string; percent: number }>(
    `select c.code, c.percent from coupons c where c.code = $1 and c.active and (c.product_id is null or c.product_id = $2) and (c.expires_at is null or c.expires_at > now()) and (c.max_uses is null or ${USES} + (select count(*) from orders o where o.coupon = c.code and o.status = 'created' and o.email <> $3 and o.created_at > now() - interval '15 minutes') < c.max_uses)`,
    [code.trim().toUpperCase(), productId, buyer]))[0] ?? null;

export const saveCoupon = (c: { code: string; percent: number; productId: string | null; maxUses: number | null; expiresAt: string | null }) =>
  query("insert into coupons (code, percent, product_id, max_uses, expires_at) values ($1,$2,$3,$4,$5) on conflict (code) do nothing returning code", [c.code, c.percent, c.productId, c.maxUses, c.expiresAt]);
export const setCoupon = (code: string, active: boolean) => query("update coupons set active = $2 where code = $1 returning code", [code, active]);
export const removeCoupon = (code: string) => query("delete from coupons where code = $1 returning code", [code]);
