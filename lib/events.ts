/* Writes the site's log and reads it back for the dashboard. Each line also goes to the Google Sheet. */
import "server-only";
import { randomUUID } from "node:crypto";
import { DatabaseDown, query } from "./db.ts";
import { EVENT_WORDS, type EventType } from "./event-words.ts";
import { SUBUNITS } from "./pricing.ts";
import { bridgeReady, writeRow } from "./sheet.ts";

export type { EventType };
type Detail = { email?: string; id?: string; title?: string; meta?: Record<string, string | number | boolean | null>; ok?: boolean };

/** Notes something a visitor did. A failure here never breaks what they were doing. */
export async function record(type: EventType, { email = "", id = "", title = "", meta = {}, ok = true }: Detail) {
  const key = randomUUID();
  try {
    await query("insert into events (id, email, type, target_id, target_title, meta, ok) values ($1,$2,$3,$4,$5,$6::jsonb,$7)", [key, email, type, id, title, JSON.stringify(meta), ok]);
  } catch (error) {
    if (error instanceof DatabaseDown && bridgeReady())
      return writeRow("Site_Log", [key, ...new Date().toLocaleString("sv-SE", { timeZone: "Asia/Kolkata" }).split(" "), EVENT_WORDS[type], email, title, "", meta.amount ? `${meta.currency} ${meta.amount}` : "", ok ? "Done" : "Failed", "", type]).catch(() => {});
    console.error("An event was not saved:", type, (error as Error).message);
  }
}

export type Activity = { id: string; at: Date; email: string; type: EventType; target_title: string; meta: Detail["meta"] };
/** Visits and changes in the admin panel are left out: there are too many of one, and the other has its own list under Settings. */
/** Amounts are left out for a team member who can't open Sales. */
export const listActivity = (money: boolean, limit = 40) => query<Activity>(`select id, at, email, type, target_title, ${money ? "meta" : "meta - 'amount' - 'currency' as meta"} from events where type not in ('VISIT', 'ADMIN') order by at desc limit $1`, [limit]);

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

export type Day = { day: string; views: number; people: number; orders: number };
export type Analytics = {
  days: Day[]; signins: number; enrolled: number; started: number; certificates: number;
  sales: { title: string; currency: string; amount: number; orders: number }[];
  courses: { title: string; views: number; enrolled: number }[];
  countries: { country: string; people: number }[];
};

/** Everything on the analytics page, for the last `days` days. Money stays in the currency it was paid in, because adding currencies up would need a rate we'd have to guess. */
export async function getAnalytics(days: number): Promise<Analytics> {
  const from = "((now() at time zone 'Asia/Kolkata')::date - $1::int + 1)", on = (column: string) => `(${column} at time zone 'Asia/Kolkata')::date`;
  const [row] = await query<Analytics>(
    `with e as (select type, target_id, target_title, ${on("at")} as day from events where at > now() - make_interval(days => $1::int + 1) and ${on("at")} >= ${from}),
       paid as (select o.title, o.currency, o.amount::numeric / ${SUBUNITS} as amount, ${on("coalesce(o.paid_at, o.created_at)")} as day from orders o where o.status = 'paid' and o.amount > 0 and ${on("coalesce(o.paid_at, o.created_at)")} >= ${from})
     select (select jsonb_agg(jsonb_build_object('day', d::date::text, 'views', (select count(*) from e where e.day = d::date and type = 'COURSE_VIEW'), 'people', (select count(*) from users u where ${on("u.joined_at")} = d::date), 'orders', (select count(*) from paid where paid.day = d::date)) order by d)
         from generate_series(${from}::timestamp, (now() at time zone 'Asia/Kolkata')::date::timestamp, interval '1 day') d) as days,
       (select count(*)::int from e where type = 'LOGIN') as signins, (select count(*)::int from e where type = 'FREE_ENROLL') as enrolled, (select count(*)::int from e where type = 'CHECKOUT_INIT') as started,
       (select count(*)::int from certificates c where ${on("c.issued_at")} >= ${from}) as certificates,
       coalesce((select jsonb_agg(s) from (select title, currency, sum(amount)::float8 as amount, count(*)::int as orders from paid group by title, currency order by count(*) desc limit 50) s), '[]') as sales,
       coalesce((select jsonb_agg(v) from (select max(target_title) as title, count(*)::int as views, (select count(*)::int from enrolments n where n.product_id::text = e.target_id and ${on("n.created_at")} >= ${from}) as enrolled from e where type = 'COURSE_VIEW' group by target_id order by count(*) desc limit 12) v), '[]') as courses,
       coalesce((select jsonb_agg(c) from (select coalesce(country, '') as country, count(*)::int as people from users where ${on("joined_at")} >= ${from} group by 1 order by count(*) desc limit 12) c), '[]') as countries`, [days]);
  return row!;
}
