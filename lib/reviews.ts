/* Reviews. */
import "server-only";
import { unstable_cache } from "next/cache";
import { query } from "./db.ts";
import type { Viewer } from "./session.ts";
import { hasProduct } from "./store.ts";

export type Review = { id: string; name: string; stars: number; body: string; at: Date | string; /** Where the person first wrote it, if the admin added it. */ source: string };
export const REVIEWS_TAG = "reviews";
const shown = unstable_cache(() => query<Review & { product_id: string }>("select id, name, stars, body, source, created_at as at, product_id from reviews where status = 'shown' order by created_at desc limit 500"), ["reviews-2"], { tags: [REVIEWS_TAG], revalidate: 3600 });
/** Only what the admin has approved. */
export const getReviews = async (productId: string): Promise<Review[]> => (await shown().catch(() => [])).filter((r) => r.product_id === productId);

/** Writing again replaces the earlier review, which then waits for approval again. */
export async function saveReview(viewer: Viewer, productId: string, r: { name: string; stars: number; body: string }): Promise<boolean> {
  if (!(await hasProduct(viewer, productId))?.theirs) return false;
  await query("insert into reviews (email, name, product_id, stars, body) values ($1,$2,$3,$4,$5) on conflict (email, product_id) do update set name = excluded.name, stars = excluded.stars, body = excluded.body, status = 'waiting', created_at = now()", [viewer.email, r.name, productId, r.stars, r.body]);
  return true;
}
export const myReview = async (viewer: Viewer, productId: string) => (await query<{ stars: number; body: string; status: string }>("select stars, body, status from reviews where email = $1 and product_id = $2", [viewer.email, productId]))[0] ?? null;

/** A review a real student gave somewhere else, such as WhatsApp or Google. The admin confirms it is theirs. */
export async function addReview(productId: string, r: { name: string; stars: number; body: string; source: string }) {
  await query("insert into reviews (email, name, product_id, stars, body, source, status) values ('by-hand:' || gen_random_uuid(), $1, $2, $3, $4, $5, 'shown')", [r.name, productId, r.stars, r.body, r.source]);
}
export const deleteReview = (id: string) => query<{ name: string }>("delete from reviews where id = $1 returning name", [id]);

export type AdminReview = Review & { email: string; title: string; status: "waiting" | "shown" | "hidden" };
export const listReviews = () => query<AdminReview>("select r.id, r.name, r.email, r.stars, r.body, r.source, r.status, r.created_at as at, p.title from reviews r join products p on p.id = r.product_id order by r.status = 'waiting' desc, r.created_at desc limit 500");
export const setReview = (id: string, status: "shown" | "hidden") => query<{ name: string }>("update reviews set status = $2 where id = $1 returning name", [id, status]);
