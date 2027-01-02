import "server-only";
import { FIELDS, STAGES } from "./community.ts";
import { DatabaseDown, query, tx } from "./db.ts";
import { EVENT_WORDS, type EventType } from "./event-words.ts";
import { GoogleProblem, pushToGoogle, sheetPlace } from "./google.ts";
import { seal } from "./seal.ts";
import { hmac } from "./session.ts";
import { SUBUNITS } from "./pricing.ts";

/**
 * Keeps the Google Sheet the same as the database, through the script in integrations/google-sheet.
 * Database triggers put the ID of every changed row in sheet_queue. This sends the queued rows and only then clears them,
 * so if Google is slow or down, nothing is lost: the next change or the daily job sends it.
 */
export type Cell = string | number | boolean | null;
type Tab = {
  name: string;
  /** Column heading, and the SQL that fills it. The first column is the key. */
  columns: Record<string, string>;
  /** $1 holds the queued IDs. An ID with no row here has been deleted, or belongs in another tab. */
  from: string;
  sealed?: string;
  /** New rows go in at the top, so the latest is the first thing you see. */
  newest?: boolean;
  /** The key means nothing to people, so its column starts hidden. */
  hideKey?: boolean;
};

const IDS = "(select value from jsonb_array_elements_text($1::jsonb))";
const at = (column: string) => `coalesce(to_char(${column} at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS'), '')`;
const owned = (test: string) =>
  `coalesce((select string_agg(p.slug, ', ' order by p.position) from enrolments e join products p on p.id = e.product_id where e.email = u.email and e.revoked_at is null and (e.expires_at is null or e.expires_at > now()) and ${test}), '')`;

const india = (column: string) => `(${column} at time zone 'Asia/Kolkata')::date`;
const count = (type: EventType, more = "") => `(select count(*) from events e where e.type = '${type}' and e.at >= d.d::timestamp at time zone 'Asia/Kolkata' and e.at < (d.d + 1)::timestamp at time zone 'Asia/Kolkata' ${more})`;
const SOLD = `from orders o where o.status = 'paid' and o.amount > 0 and ${india("coalesce(o.paid_at, o.created_at)")} = d.d`;

export const TABS: Tab[] = [
  {
    name: "Daily_Summary",
    newest: true,
    columns: {
      Date: "d.d::text", Visitors: "(select count(*) from visitors where day = d.d)", Page_Views: "(select coalesce(sum(views), 0) from traffic where day = d.d)", New_Accounts: count("SIGNUP"), Sign_Ins: count("LOGIN"),
      Pressed_Pay: `(select count(distinct o.email) from orders o where o.amount > 0 and ${india("o.created_at")} = d.d)`, Paid_Orders: `(select count(*) ${SOLD})`, Revenue_INR: `(select coalesce(round(sum(o.amount::numeric / ${SUBUNITS}), 2), 0) ${SOLD} and o.currency = 'INR')`,
      Other_Currencies: `coalesce((select string_agg(x.currency || ' ' || x.sum, ', ') from (select o.currency, round(sum(o.amount::numeric / ${SUBUNITS}), 2) as sum ${SOLD} and o.currency <> 'INR' group by 1) x), '')`,
      Not_Finished: `(select count(distinct o.email) from orders o where o.status = 'created' and ${india("o.created_at")} = d.d and not exists (select 1 from orders p where p.email = o.email and p.product_id is not distinct from o.product_id and p.link_id is not distinct from o.link_id and p.status <> 'created'))`,
      Refunds: count("REFUND"), Codes_Sent_OTP: count("EMAIL_SENT", "and e.target_title like '%(OTP)'"), Other_Emails_Sent: count("EMAIL_SENT", "and e.target_title not like '%(OTP)'"), Emails_Not_Sent: count("EMAIL_FAILED"), Auto_DMs_Sent: count("DM_SENT"), YouTube_Replies: count("YT_REPLY"), Posts_Published: count("POST_LIVE"),
      Short_Link_Clicks: count("LINK_CLICK"), Community_Joins: count("COMMUNITY_JOIN"), Lessons_Finished: count("LESSON_COMPLETE"), Certificates: count("CERTIFICATE_ISSUED"), Admin_Changes: count("ADMIN"),
    },
    from: "(select value::date as d from jsonb_array_elements_text($1::jsonb)) d order by d.d",
  },
  {
    name: "Site_Log",
    newest: true,
    hideKey: true,
    columns: {
      ID: "e.id", Date: `to_char(e.at at time zone 'Asia/Kolkata', 'YYYY-MM-DD')`, Time_India: `to_char(e.at at time zone 'Asia/Kolkata', 'HH24:MI:SS')`, What_Happened: `case e.type ${Object.entries(EVENT_WORDS).map(([type, words]) => `when '${type}' then '${words}'`).join(" ")} else e.type end`,
      Who: "case when e.email like '%@phone.invalid' then '+' || split_part(e.email, '@', 1) when e.email <> '' then e.email when e.type in ('VISIT', 'COURSE_VIEW', 'LINK_CLICK') then 'A visitor' else '' end", About: "e.target_title",
      Details: "coalesce(nullif(concat_ws(', ', nullif(e.meta ->> 'detail', ''), 'From ' || nullif(e.meta ->> 'source', ''), 'With ' || nullif(e.meta ->> 'provider', ''), 'Payment ID ' || nullif(e.meta ->> 'payment', '')), ''), '')",
      Amount: "coalesce((e.meta ->> 'currency') || ' ' || (e.meta ->> 'amount'), '')", Result: "case when e.type = 'CHECKOUT_INIT' then 'Waiting for payment' when e.ok then 'Done' else 'Failed' end", Place: "concat_ws(', ', nullif(e.meta ->> 'city', ''), nullif(e.meta ->> 'country', ''))", Event_Type: "e.type",
    },
    from: `events e where e.id::text in ${IDS} order by e.at`,
  },
  {
    name: "Users_Log",
    columns: {
      User_ID: "u.id", Timestamp_Joined: at("u.joined_at"), Last_Login: at("u.last_login"), Login_Count: "u.login_count", Full_Name: "u.name", Email: "u.email", Auth_Provider: "u.provider",
      Avatar_URL: "u.avatar", Country: "u.country", Currency: "u.currency", Enrolled_Courses: owned("p.kind = 'course'"), Purchased_Products: owned("p.kind <> 'course'"), Status: "u.status",
      Course_Progress: `coalesce((select string_agg(c.slug || ' ' || (100 * c.done / c.total) || '%', ', ' order by c.position) from (
        select p.slug, p.position, count(*) as total, count(x.lesson_id) as done from products p join modules m on m.product_id = p.id join lessons l on l.module_id = m.id left join progress x on x.lesson_id = l.id and x.email = u.email group by p.id) c where c.done > 0), '')`,
      Certificates: "coalesce((select string_agg(c.id, ', ' order by c.issued_at) from certificates c where c.email = u.email), '')",
      Student_or_Working: "case u.profession when 'student' then 'Student' when 'working_professional' then 'Working' else '' end",
      Studies_or_Works_In: `case u.detail ${Object.entries({ ...STAGES, ...FIELDS }).map(([id, words]) => `when '${id}' then '${words}'`).join(" ")} else '' end`,
      Phone: "coalesce(u.phone, '')",
    },
    from: `users u where u.id::text in ${IDS} order by u.joined_at`,
  },
  {
    name: "Courses_Catalog",
    columns: {
      Course_ID: "p.id", Slug: "p.slug", Title: "p.title", Subtitle: "p.summary",
      Category: "case p.track when 'ai' then 'AI' when 'agents' then 'Agents' when 'hacking' then 'Hacking' when 'cyber' then 'Cybersecurity' when 'osint' then 'OSINT' end", Level: "p.level", Thumbnail_URL: "p.thumbnail",
      Price_INR: "p.price_inr", Price_USD: "p.price_usd", Discount_Price_INR: "p.sale_inr", Discount_Price_USD: "p.sale_usd", Published: "p.published", Created_At: at("p.created_at"), Updated_At: at("p.updated_at"), Certificate_Percent: "p.pass_percent", Featured: "p.featured",
    },
    from: `products p where p.kind = 'course' and p.id::text in ${IDS} order by p.position`,
  },
  {
    name: "Course_Curriculum",
    columns: {
      Item_ID: "l.id", Course_ID: "m.product_id", Section_Order: "m.position + 1", Section_Title: "m.title", SubSection_Title: "l.part", Lesson_Order: "l.position + 1", Lesson_Title: "l.title",
      Content_Type: "initcap(l.kind)", Video_Source_Encoded: "l.video_id", Duration: "l.seconds", Is_Free_Preview: "l.preview",
      Notes_Or_Links: "concat_ws(e'\\n\\n', nullif(l.summary, ''), nullif(l.body, ''), nullif(l.link, ''))",
    },
    from: `lessons l join modules m on m.id = l.module_id where l.id::text in ${IDS} order by m.product_id, m.position, l.position`,
    sealed: "Video_Source_Encoded",
  },
  {
    name: "Digital_Products",
    columns: {
      Product_ID: "p.id", Slug: "p.slug", Title: "p.title",
      Product_Type: "case when p.kind = 'bundle' then 'Bundle' when p.format = 'pdf' then 'PDF_Guide' when p.format = 'app' then 'External_Web_App' when p.format = 'prompts' then 'Prompt_Pack' when p.format = 'code' then 'Source_Code' else 'Tool_Vault' end",
      Description: "p.summary", Cover_Image_URL: "p.thumbnail",
      Delivery_URL_Encoded: "(select string_agg(coalesce(r.url, 'https://drive.google.com/file/d/' || r.drive_id || '/view'), e'\\n' order by r.position) from resources r where r.product_id = p.id)",
      Price_INR: "p.price_inr", Price_USD: "p.price_usd", Published: "p.published", Created_At: at("p.created_at"),
    },
    from: `products p where p.kind <> 'course' and p.id::text in ${IDS} order by p.position`,
    sealed: "Delivery_URL_Encoded",
  },
  {
    name: "Orders_Revenue",
    newest: true,
    columns: {
      Order_ID: "o.id", Timestamp: at("coalesce(o.paid_at, o.created_at)"), User_Email: "o.email", Item_Type: "case when p.kind = 'course' then 'Course' when p.id is null then 'Payment_Link' else 'Product' end", Item_ID: "coalesce(o.product_id, o.link_id)", Item_Title: "o.title",
      Amount: `round(o.amount::numeric / ${SUBUNITS}, 3)`, Currency: "o.currency", Payment_Gateway: "case when o.id like 'free\\_%' then 'Free_Enroll' else 'Razorpay' end", Payment_Status: "o.status", Transaction_Ref: "o.payment_id",
      Customer_Name: "coalesce(nullif(o.name, ''), (select u.name from users u where u.email = o.email), '')", Phone: "coalesce(nullif(o.phone, ''), (select '+' || u.phone from users u where u.email = o.email), '')", Country: "o.country", Coupon: "o.coupon", Came_From: "o.source",
    },
    from: `orders o left join products p on p.id = o.product_id where o.id in ${IDS} order by o.created_at`,
  },
  {
    name: "Site_Content",
    columns: {
      Version_ID: "s.id", Published_At: at("s.at"), Headline: "s.content -> 'hero' ->> 'title'", Announcement: "case when (s.content -> 'bar' ->> 'on')::boolean then s.content -> 'bar' ->> 'text' else '' end",
      Main_Colour: "s.content -> 'look' ->> 'signal'", Content_JSON: "left(s.content::text, 49000)", // a cell holds 50,000 characters
    },
    from: `site_versions s where s.id::text in ${IDS} order by s.at`,
  },
];

/** The older way in, a script inside the Sheet. It is also a backup to read from when the database is down. */
export const bridgeReady = () => Boolean(process.env.SHEET_BRIDGE_URL && process.env.SHEET_BRIDGE_SECRET);
/** Either the script, or a Google account connected under Settings. */
export const sheetReady = async () => bridgeReady() || Boolean((await sheetPlace().catch(() => null))?.id);

/** The script's own words when it refuses, such as "the Sheet is shared with anyone who has the link". */
export class SheetError extends Error {}

export async function callSheet<T = unknown>(body: Record<string, unknown>, wait = 25_000): Promise<T> {
  if (!bridgeReady()) throw new SheetError("The Google Sheet isn't connected.");
  const payload = JSON.stringify(body);
  const ts = Date.now();
  let reply: { ok: boolean; error?: string; result?: T };
  try {
    const response = await fetch(process.env.SHEET_BRIDGE_URL!, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ts, sig: hmac(`${ts}.${payload}`, process.env.SHEET_BRIDGE_SECRET!), payload }),
      cache: "no-store",
      signal: AbortSignal.timeout(wait),
    });
    reply = await response.json();
  } catch (error) {
    throw new SheetError(`The Google Sheet script didn't answer properly (${(error as Error).name}). Check that it is deployed with access set to Anyone.`);
  }
  if (!reply.ok) throw new SheetError(reply.error ?? "The Google Sheet refused the change.");
  return reply.result as T;
}

export type SheetStatus = { waiting: number; oldest: Date | null; lastSent: Date | null; problem: string };

/** Kept in the database, so the admin panel can show why the Sheet is behind. */
const note = (problem: string) =>
  query("insert into admin_state (key, value, at) values ('sheet', $1, now()) on conflict (key) do update set value = excluded.value, at = excluded.at", [problem]);

export async function sheetStatus(): Promise<SheetStatus> {
  const [row] = await query<SheetStatus>(
    `select (select count(*)::int from sheet_queue) as waiting, (select min(queued_at) from sheet_queue) as oldest,
       (select at from admin_state where key = 'sheet' and value = '') as "lastSent", coalesce((select value from admin_state where key = 'sheet'), '') as problem`);
  return row!;
}

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
const BATCH = 300;

/** Changes many queued rows at once. It first waits until nobody else is changing the queue and keeps others out for that instant, so it and a sale or a sign-up can never block each other. */
const alone = (sql: string, params: unknown[] = []) => tx(async (run) => { await run("lock table sheet_queue in exclusive mode"); return run(sql, params); });

/** Sends everything in the queue. Safe to call as often as you like: only one runs at a time, and a second one waits its turn. */
export async function syncSheet(): Promise<{ sent: number; problem: string }> {
  if (!(await sheetReady())) return { sent: 0, problem: "The Google Sheet isn't connected." };
  const run = crypto.randomUUID(); // so a slow run never takes away the lease of the one after it
  let sent = 0;
  try {
    for (let turn = 0; ; turn++) {
      if (!(await query("select 1 from sheet_queue limit 1")).length) return { sent, problem: "" };
      const [lease] = await query(
        `insert into admin_state (key, value, at) values ('sheet-lease', $1, now()) on conflict (key) do update set at = now(), value = excluded.value where admin_state.at < now() - interval '90 seconds' returning key`, [run]);
      if (lease) break;
      if (turn >= 5) return { sent, problem: "" }; // whoever holds the lease is working through the queue
      await pause(1500);
    }
    try {
      // Anything new changes today's totals. Just after midnight it may still belong to yesterday.
      await alone(`insert into sheet_queue (tab, key) select 'Daily_Summary', (${india("now()")} - n)::text from generate_series(0, 1) n on conflict (tab, key) do update set queued_at = clock_timestamp()`);
      for (let round = 0; round < 20; round++) {
        const queued = await query<{ tab: string; key: string; stamp: string }>("select tab, key, queued_at::text as stamp from sheet_queue order by queued_at limit $1", [BATCH]);
        if (!queued.length) break;
        await push(queued);
        // Rows that changed again while they were being sent have a new stamp, so they stay queued.
        await alone(
          "delete from sheet_queue q using jsonb_to_recordset($1::jsonb) as t(tab text, key text, stamp timestamptz) where q.tab = t.tab and q.key = t.key and q.queued_at = t.stamp", [JSON.stringify(queued)]);
        if (!(await query("update admin_state set at = now() where key = 'sheet-lease' and value = $1 returning key", [run])).length) break;
        sent += queued.filter((q) => q.tab !== "Daily_Summary").length;
      }
    } finally {
      await query("delete from admin_state where key = 'sheet-lease' and value = $1", [run]);
    }
    await note("");
    return { sent, problem: "" };
  } catch (error) {
    const problem = error instanceof SheetError || error instanceof GoogleProblem ? error.message : "The last attempt failed on our side. The server log has the details.";
    console.error("Google Sheet sync:", (error as Error).message);
    if (!(error instanceof DatabaseDown)) await note(problem).catch(() => {});
    return { sent, problem };
  }
}

async function push(queued: { tab: string; key: string }[]) {
  const tabs = [];
  for (const tab of TABS) {
    const keys = queued.filter((q) => q.tab === tab.name).map((q) => q.key);
    if (!keys.length) continue;
    const headers = Object.keys(tab.columns), hidden = headers.indexOf(tab.sealed ?? "");
    const rows = (await query<{ cells: Cell[] }>(`select jsonb_build_array(${Object.values(tab.columns).join(", ")}) as cells from ${tab.from}`, [JSON.stringify(keys)]))
      .map(({ cells }) => cells.map((cell, i) => (i === hidden ? seal(String(cell ?? "")) : (cell ?? ""))));
    const found = new Set(rows.map((row) => row[0]));
    tabs.push({ name: tab.name, newest: tab.newest, hideKey: tab.hideKey, headers, rows, remove: keys.filter((key) => !found.has(key)) });
  }
  if (tabs.length) await (bridgeReady() ? callSheet({ action: "push", tabs }) : pushToGoogle(tabs));
}

/** Queues every row again, for a Sheet that is new, was edited by hand, or was emptied. */
export const queueEverything = () =>
  alone(
    `insert into sheet_queue (tab, key)
     select tab, key from (
       select 1 as n, 'Daily_Summary' as tab, day::text as key, day::timestamptz as at from (select day from visitors union select day from traffic union select ${india("at")} from events union select ${india("coalesce(paid_at, created_at)")} from orders) x
       union all select 2, 'Orders_Revenue', id, created_at from orders union all select 3, 'Site_Log', id::text, at from events union all select 4, 'Users_Log', id::text, joined_at from users
       union all select 5, 'Courses_Catalog', id::text, created_at from products where kind = 'course' union all select 5, 'Digital_Products', id::text, created_at from products where kind <> 'course' union all select 6, 'Course_Curriculum', id::text, now() from lessons union all select 7, 'Site_Content', id::text, at from site_versions) q order by n, at
     on conflict (tab, key) do update set queued_at = clock_timestamp()`);

/** Writes one row straight to the Sheet, for when the database is down. */
export async function writeRow(tabName: string, row: Cell[]) {
  const tab = TABS.find((t) => t.name === tabName)!;
  await callSheet({ action: "push", tabs: [{ name: tab.name, headers: Object.keys(tab.columns), rows: [row], remove: [] }] });
}

/** Rows as objects keyed by header. With `where`, only those whose column has exactly that value. */
export const readTab = (tab: string, where?: { column: string; value: string }) => callSheet<Record<string, Cell>[]>({ action: "read", tab, where }, 12_000);
