import "server-only";
import { randomUUID } from "node:crypto";
import { DatabaseDown, query } from "./db.ts";
import { SUBUNITS } from "./pricing.ts";
import { sheetReady, writeRow } from "./sheet.ts";

export type EventType = "SIGNUP" | "LOGIN" | "COURSE_VIEW" | "LESSON_COMPLETE" | "PRODUCT_DOWNLOAD" | "CHECKOUT_INIT" | "PURCHASE_SUCCESS" | "FREE_ENROLL" | "CERTIFICATE_ISSUED";
type Detail = { email?: string; id?: string; title?: string; meta?: Record<string, string | number | boolean | null> };

/** Notes something a visitor did. A failure here never breaks what they were doing. */
export async function record(type: EventType, { email = "", id = "", title = "", meta = {} }: Detail) {
  const key = randomUUID();
  try {
    await query("insert into events (id, email, type, target_id, target_title, meta) values ($1,$2,$3,$4,$5,$6::jsonb)", [key, email, type, id, title, JSON.stringify(meta)]);
  } catch (error) {
    if (error instanceof DatabaseDown && sheetReady())
      return writeRow("Activity_Telemetry", [key, new Date().toISOString().slice(0, 19).replace("T", " "), email, type, id, title, JSON.stringify(meta)]).catch(() => {});
    console.error("An event was not saved:", type, (error as Error).message);
  }
}

export type Activity = { id: string; at: Date; email: string; type: EventType; target_title: string; meta: Detail["meta"] };
export const listActivity = (limit = 40) => query<Activity>("select id, at, email, type, target_title, meta from events order by at desc limit $1", [limit]);

export type Numbers = {
  users: number; newUsers: number; loginsToday: number; enrolments: number; learners: number; lessonsDone: number;
  inr: number; usd: number; other: { currency: string; amount: number }[]; orders: number;
  viewed: { title: string; views: number }[];
};

/** A day starts at midnight in India. Refunded orders don't count as revenue, and free ones add nothing. */
export async function getNumbers(): Promise<Numbers> {
  const today = "(date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata')";
  const [row] = await query<Numbers>(
    `with sales as (select o.currency, sum(o.amount::numeric / ${SUBUNITS})::float8 as amount, count(*)::int as orders from orders o where o.status = 'paid' and o.amount > 0 group by o.currency)
     select (select count(*)::int from users) as users, (select count(*)::int from users where joined_at > now() - interval '7 days') as "newUsers",
       (select count(distinct email)::int from events where type = 'LOGIN' and at >= ${today}) as "loginsToday",
       (select count(*)::int from enrolments where revoked_at is null) as enrolments, (select count(distinct email)::int from enrolments where revoked_at is null) as learners, (select count(*)::int from progress) as "lessonsDone",
       coalesce((select amount from sales where currency = 'INR'), 0) as inr, coalesce((select amount from sales where currency = 'USD'), 0) as usd,
       coalesce((select jsonb_agg(jsonb_build_object('currency', currency, 'amount', amount)) from sales where currency not in ('INR', 'USD')), '[]') as other, coalesce((select sum(orders)::int from sales), 0) as orders,
       coalesce((select jsonb_agg(v) from (select max(target_title) as title, count(*)::int as views from events where type = 'COURSE_VIEW' and at > now() - interval '30 days' group by target_id order by count(*) desc limit 5) v), '[]') as viewed`);
  return row!;
}
