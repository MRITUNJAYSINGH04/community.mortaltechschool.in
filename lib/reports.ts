/* Every figure in the admin's dashboard and reports. */
import "server-only";
import { aboutWords } from "./community.ts";
import { query } from "./db.ts";
import { SUBUNITS, type Rates } from "./pricing.ts";
import { getRates } from "./region.ts";

const TODAY = "(now() at time zone 'Asia/Kolkata')::date", on = (column: string) => `(${column} at time zone 'Asia/Kolkata')::date`;
const PAID_ON = on("coalesce(o.paid_at, o.created_at)");

/** Rupees, for adding up sales made in different currencies. Uses today's rate, so it is "about". */
export const inRupees = (amount: number, currency: string, rates: Rates) => (currency === "INR" ? amount : (amount / (rates[currency] ?? 1)) * (rates.INR ?? 1));

export type BoardDay = { day: string; signups: number; buyers: number; revenue: number; views: number; visitors: number };
export type Board = {
  /** Oldest first, and twice as long as asked for: the first half is the period before, to compare with. */
  days: BoardDay[]; buyers: [now: number, before: number]; converted: boolean;
  sources: { source: string; views: number; orders: number }[]; pages: { path: string; views: number }[]; countries: { country: string; views: number }[];
};

export async function getBoard(length: number): Promise<Board> {
  const [[row], rates] = await Promise.all([
    query<{ days: (Omit<BoardDay, "revenue"> & { sales: Record<string, number> | null })[]; buyers: number; before: number } & Pick<Board, "sources" | "pages" | "countries">>(
      `with d as (select d::date as day from generate_series((${TODAY} - ($1::int * 2 - 1))::timestamp, ${TODAY}::timestamp, interval '1 day') d),
         paid as (select ${PAID_ON} as day, o.email, o.currency, o.source, o.amount::numeric / ${SUBUNITS} as amount from orders o where o.status = 'paid' and o.amount > 0 and ${PAID_ON} > ${TODAY} - $1::int * 2),
         joined as (select ${on("joined_at")} as day, count(*) as n from users group by 1), seen as (select day, sum(views) as n from traffic group by 1), came as (select day, count(*) as n from visitors group by 1), t as (select * from traffic where day > ${TODAY} - $1::int)
       select (select jsonb_agg(jsonb_build_object('day', d.day::text, 'signups', coalesce(j.n, 0), 'views', coalesce(s.n, 0), 'visitors', coalesce(c.n, 0), 'buyers', (select count(distinct email) from paid where paid.day = d.day),
           'sales', (select jsonb_object_agg(currency, amount) from (select currency, sum(amount)::float8 as amount from paid where paid.day = d.day group by 1) x)) order by d.day) from d left join joined j on j.day = d.day left join seen s on s.day = d.day left join came c on c.day = d.day) as days,
         (select count(distinct email)::int from paid where day > ${TODAY} - $1::int) as buyers, (select count(distinct email)::int from paid where day <= ${TODAY} - $1::int) as before,
         coalesce((select jsonb_agg(x) from (select source, sum(views)::int as views, (select count(*)::int from paid p where p.source = t.source and p.day > ${TODAY} - $1::int) as orders from t group by source order by 2 desc limit 8) x), '[]') as sources,
         coalesce((select jsonb_agg(x) from (select path, sum(views)::int as views from t group by path order by 2 desc limit 8) x), '[]') as pages,
         coalesce((select jsonb_agg(x) from (select country, sum(views)::int as views from t group by country order by 2 desc limit 8) x), '[]') as countries`, [length]), getRates()]);
  const days = row!.days.map(({ sales, ...d }) => ({ ...d, revenue: Object.entries(sales ?? {}).reduce((n, [code, amount]) => n + inRupees(amount, code, rates), 0) }));
  return { days, buyers: [row!.buyers, row!.before], converted: row!.days.some((d) => Object.keys(d.sales ?? {}).some((c) => c !== "INR")), sources: row!.sources, pages: row!.pages, countries: row!.countries };
}

export type WorkDay = { day: string; n: number };
/** Every change made in the admin panel and every post that went out, for the last 53 weeks. */
export const getWork = () => query<WorkDay>(
  `select day::text as day, sum(n)::int as n from (select ${on("at")} as day, count(*) as n from admin_log where at > now() - interval '372 days' group by 1
     union all select ${on("posted_at")}, count(*) from social_targets where posted_at > now() - interval '372 days' group by 1) x group by day order by day`);

/** Money from paid orders, in rupees. `days` is two years up to today, oldest first. `hours` is today and yesterday, 48 in all. */
export type Takings = { days: { day: string; n: number; orders: number }[]; hours: { n: number; orders: number }[]; all: { n: number; orders: number }; converted: boolean };
/** With `product`, only that product or payment link. */
export async function getTakings(product = ""): Promise<Takings> {
  const paid = `from orders o where o.status = 'paid' and o.amount > 0 and ($1::text = '' or coalesce(o.product_id, o.link_id)::text = $1)`, at = "coalesce(o.paid_at, o.created_at)", sum = `sum(o.amount::numeric / ${SUBUNITS})::float8 as amount, count(*)::int as orders`;
  type Row = { currency: string; amount: number; orders: number };
  const [[{ today }], byDay, byHour, every, rates] = await Promise.all([
    query<{ today: string }>(`select ${TODAY}::text as today`) as Promise<[{ today: string }]>,
    query<Row & { day: string }>(`select ${PAID_ON}::text as day, o.currency, ${sum} ${paid} and ${PAID_ON} > ${TODAY} - 730 group by 1, 2`, [product]),
    query<Row & { hour: number }>(`select (extract(epoch from date_trunc('hour', ${at} at time zone 'Asia/Kolkata') - (${TODAY} - 1)::timestamp) / 3600)::int as hour, o.currency, ${sum} ${paid} and ${PAID_ON} >= ${TODAY} - 1 group by 1, 2`, [product]),
    query<Row>(`select o.currency, ${sum} ${paid} group by 1`, [product]), getRates()]);
  const add = (rows: Row[]) => rows.reduce((t, r) => ({ n: t.n + inRupees(r.amount, r.currency, rates), orders: t.orders + r.orders }), { n: 0, orders: 0 });
  const days = new Map<string, Row[]>(), end = Date.parse(`${today}T00:00:00Z`);
  for (const row of byDay) days.set(row.day, [...(days.get(row.day) ?? []), row]);
  return {
    days: Array.from({ length: 730 }, (_, i) => { const day = new Date(end - (729 - i) * 86_400_000).toISOString().slice(0, 10); return { day, ...add(days.get(day) ?? []) }; }),
    hours: Array.from({ length: 48 }, (_, i) => add(byHour.filter((r) => r.hour === i))), all: add(every), converted: every.some((r) => r.currency !== "INR"),
  };
}

/**
 * One try at paying. `stopped` never paid. `later` didn't finish this time, but the same person then paid for the same thing. `open` started in the last 15 minutes.
 * Free orders aren't payments, so they aren't here.
 */
export type Payment = { id: string; at: string; started: string; item: string; title: string; kind: "Course" | "Product" | "Payment link"; name: string; email: string; phone: string; amount: number; currency: string; state: "paid" | "refunded" | "stopped" | "later" | "open"; country: string | null; source: string; coupon: string | null; payment: string | null; answers: { q: string; a: string }[] };
export const PAYMENT_LIMIT = 5000;
export const getPayments = async (): Promise<Payment[]> =>
  (await query<Omit<Payment, "at" | "started"> & { at: Date; started: Date }>(
    `select o.id, coalesce(o.paid_at, o.created_at) as at, o.created_at as started, coalesce(o.product_id, o.link_id)::text as item, o.title, case when p.id is null then 'Payment link' when p.kind = 'course' then 'Course' else 'Product' end as kind,
       coalesce(nullif(o.name, ''), u.name, '') as name, o.email, coalesce(nullif(o.phone, ''), u.phone, '') as phone, (o.amount::numeric / ${SUBUNITS})::float8 as amount, o.currency, o.country, o.source, o.coupon, o.payment_id as payment, o.answers,
       case when o.status <> 'created' then o.status when exists (select 1 from orders x where x.email = o.email and x.product_id is not distinct from o.product_id and x.link_id is not distinct from o.link_id and x.status <> 'created') then 'later' when o.created_at > now() - interval '15 minutes' then 'open' else 'stopped' end as state
     from orders o left join products p on p.id = o.product_id left join users u on u.email = o.email where o.amount > 0 order by 2 desc limit ${PAYMENT_LIMIT}`)).map((r) => ({ ...r, at: new Date(r.at).toISOString(), started: new Date(r.started).toISOString() }));

/** Where visits came from. Countries have been counted from the start, cities since `since`. */
export type Crowd = { people: number; views: number; countries: { country: string; views: number }[]; cities: { city: string; country: string; views: number }[]; since: string | null };
export const getCrowd = async (days: number): Promise<Crowd> =>
  (await query<Crowd>(
    `select (select count(*)::int from visitors where day > ${TODAY} - $1::int) as people, coalesce((select sum(views)::int from traffic where day > ${TODAY} - $1::int), 0) as views, (select min(day)::text from places) as since,
       coalesce((select jsonb_agg(x) from (select country, sum(views)::int as views from traffic where day > ${TODAY} - $1::int group by 1 order by 2 desc, 1 limit 30) x), '[]') as countries,
       coalesce((select jsonb_agg(x) from (select city, country, sum(views)::int as views from places where day > ${TODAY} - $1::int group by city, country, region order by 3 desc, 1 limit 30) x), '[]') as cities`, [days]))[0]!;

/** What everyone with an account says they do, most common first. */
export const getAudience = async () => (await query<{ profession: string | null; detail: string | null; n: number }>("select profession, detail, count(*)::int as n from users where login_count > 0 group by 1, 2 order by 3 desc")).map((r) => ({ words: aboutWords(r.profession, r.detail), n: r.n }));

/* ---------- Sheets ---------- */

export const SHEETS = { learners: "Learners", community: "Community forms", orders: "Orders", unfinished: "Unfinished payments", waitlists: "Waitlists" } as const;
export type SheetId = keyof typeof SHEETS;
export const isSheet = (id: string): id is SheetId => Object.hasOwn(SHEETS, id);
export type Cell = string | number | null;
/** `group` is the column to sort people into by default. */
export type Sheet = { columns: { name: string; kind: "text" | "number" | "date" }[]; groups: number[]; rows: Cell[][] };
const text = (name: string) => ({ name, kind: "text" as const }), number = (name: string) => ({ name, kind: "number" as const }), date = (name: string) => ({ name, kind: "date" as const });

export async function getSheet(id: SheetId, names: { field: (category: string | null, profession: string) => string; contact: (email: string) => string; country: (code: string | null) => string }, money = true): Promise<Sheet> {
  const sheet = await readSheet(id, names);
  const paid = money ? -1 : sheet.columns.findIndex((c) => c.name.startsWith("Paid"));
  if (paid < 0) return sheet;
  const keep = <T,>(list: T[]) => list.filter((_, i) => i !== paid);
  return { columns: keep(sheet.columns), groups: sheet.groups.map((g) => (g > paid ? g - 1 : g)), rows: sheet.rows.map(keep) };
}
async function readSheet(id: SheetId, names: Parameters<typeof getSheet>[1]): Promise<Sheet> {
  const iso = (d: Date | string | null) => (d ? new Date(d).toISOString() : null);
  if (id === "learners") {
    const [rows, rates] = await Promise.all([query<{ name: string; email: string; provider: string; country: string | null; profession: string | null; detail: string | null; joined: Date | null; last: Date | null; products: string[]; done: number; certificates: number; paid: Record<string, number> | null; blocked: boolean }>(
      `select u.name, u.email, u.provider, u.country, u.profession, u.detail, u.joined_at as joined, u.last_login as last, u.status = 'blocked' as blocked,
         coalesce((select jsonb_agg(p.title) from enrolments e join products p on p.id = e.product_id where e.email = u.email and e.revoked_at is null), '[]') as products, (select count(*)::int from progress where email = u.email) as done, (select count(*)::int from certificates where email = u.email) as certificates,
         (select jsonb_object_agg(currency, amount) from (select o.currency, sum(o.amount::numeric / ${SUBUNITS})::float8 as amount from orders o where o.email = u.email and o.status = 'paid' and o.amount > 0 group by 1) x) as paid
       from users u order by u.joined_at desc nulls last limit 5000`), getRates()]);
    return {
      columns: [text("Name"), text("Email or phone"), text("Type"), text("Has"), number("Paid (₹, about)"), number("Lessons done"), number("Certificates"), text("Country"), text("Joined with"), date("Joined"), date("Last seen"), text("Does"), text("Studies or works in")], groups: [2, 11, 12, 3, 7, 8],
      rows: rows.map((r) => { const paid = Math.round(Object.entries(r.paid ?? {}).reduce((n, [c, a]) => n + inRupees(a, c, rates), 0)); return [r.name, names.contact(r.email), r.blocked ? "Blocked" : paid ? "Paid" : r.products.length ? "Free" : "Signed up only", r.products.join(", "), paid, r.done, r.certificates, names.country(r.country), r.provider, iso(r.joined), iso(r.last), ...aboutWords(r.profession, r.detail)]; }),
    };
  }
  if (id === "community") {
    const rows = await query<{ name: string; email: string; phone: string; profession: string; category: string | null; created_at: Date }>("select name, email, phone, profession, category, created_at from community_members order by created_at desc limit 5000");
    return { columns: [text("Name"), text("Category"), text("Phone"), text("Email"), date("Joined")], groups: [1], rows: rows.map((r) => [r.name, names.field(r.category, r.profession), r.phone, r.email, iso(r.created_at)]) };
  }
  if (id === "waitlists") {
    const rows = await query<{ email: string; interest: string; created_at: Date }>("select email, interest, created_at from leads order by created_at desc limit 5000");
    return { columns: [text("Email"), text("Asked for"), date("Date")], groups: [1], rows: rows.map((r) => [r.email, r.interest, iso(r.created_at)]) };
  }
  // A payment that was started and never paid, and that the same person didn't pay for later.
  const rows = await query<{ title: string; email: string; amount: number; currency: string; country: string | null; payment_id: string | null; status: string; at: Date; coupon: string | null; source: string }>(
    `select o.title, o.email, (o.amount::numeric / ${SUBUNITS})::float8 as amount, o.currency, o.country, o.payment_id, o.status, coalesce(o.paid_at, o.created_at) as at, o.coupon, o.source from orders o
     where ${id === "orders" ? "o.status <> 'created'" : "o.status = 'created' and o.created_at < now() - interval '15 minutes' and not exists (select 1 from orders p where p.email = o.email and p.product_id is not distinct from o.product_id and p.link_id is not distinct from o.link_id and p.status <> 'created')"} order by at desc limit 5000`);
  return id === "orders"
    ? { columns: [text("Product"), text("Email or phone"), number("Amount"), text("Currency"), text("Status"), text("Country"), text("Came from"), text("Coupon"), text("Payment ID"), date("Date")], groups: [0, 4, 3, 5, 6], rows: rows.map((r) => [r.title, names.contact(r.email), r.amount, r.currency, r.status === "paid" ? "Paid" : "Refunded", names.country(r.country), r.source || "", r.coupon ?? "", r.payment_id, iso(r.at)]) }
    : { columns: [text("Product"), text("Email or phone"), number("Amount"), text("Currency"), text("Country"), text("Came from"), date("Started")], groups: [0, 4], rows: rows.map((r) => [r.title, names.contact(r.email), r.amount, r.currency, names.country(r.country), r.source || "", iso(r.at)]) };
}
