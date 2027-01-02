/* Courses, lessons, orders, access, progress and certificates: the main questions the site asks its database. Whether someone may open something is decided here. */
import "server-only";
import { randomInt } from "node:crypto";
import type { Extra, LessonKind, PageWords, Product } from "./catalog.ts";
import { certificatePath, slugOf, type Own } from "./certificate-path.ts";
import { DatabaseDown, query, tx } from "./db.ts";
import { Problem } from "./problem.ts";
import { ownedFromSheet, pageFromSheet, videoFromSheet } from "./sheet-fallback.ts";
import type { Viewer } from "./session.ts";
import { who } from "./who.ts";

/* ---------- Public catalogue. Never selects video_id, body, link, drive_id or url. ---------- */

const PRODUCT = `
  select p.id, p.slug, p.kind, p.format, p.track, p.title, p.formerly, p.summary, p.level, p.thumbnail, p.outcomes, p.tools, p.needs, p.published, p.waitlist, p.pass_percent as "passPercent", p.featured, p.presell, p.hidden, p.page, coalesce((select jsonb_agg(s.old) from slugs s where s.product_id = p.id), '[]') as "oldSlugs",
    jsonb_build_object('INR', p.price_inr, 'USD', p.price_usd, 'ppp', p.price_ppp, 'saleINR', p.sale_inr, 'saleUSD', p.sale_usd, 'auto', p.auto_price, 'fixed', p.fixed, 'zones', p.zone_prices) as price,
    case when (p.page ->> 'count')::boolean then (select count(*)::int from enrolments e where e.product_id = p.id and e.revoked_at is null) end as students,
    coalesce((select jsonb_agg(jsonb_build_object('title', m.title, 'handsOn', m.hands_on, 'lessons',
      coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'title', l.title, 'kind', l.kind, 'part', l.part, 'seconds', l.seconds, 'ready', l.ready, 'preview', l.preview and l.ready) order by l.position)
        from lessons l where l.module_id = m.id), '[]')) order by m.position)
      from modules m where m.product_id = p.id), '[]') as modules,
    coalesce((select jsonb_agg(jsonb_build_object('slug', c.slug, 'title', c.title, 'open', c.published and not c.hidden) order by c.position)
      from bundle_items b join products c on c.id = b.product_id where b.bundle_id = p.id), '[]') as includes,
    (select count(*)::int from lessons l join modules m on m.id = l.module_id where m.product_id = p.id) as lessons,
    (select count(*) filter (where l.ready)::int from lessons l join modules m on m.id = l.module_id where m.product_id = p.id) as "lessonsReady",
    (select count(*)::int from resources r where r.product_id = p.id) as files,
    (select count(*)::int from resources r where r.product_id = p.id and coalesce(r.url, '') like 'https://%') as links,
    (select count(distinct m.id)::int from lessons l join modules m on m.id = l.module_id where m.product_id = p.id and l.body <> '') as guides,
    case p.kind
      when 'course' then exists (select 1 from lessons l join modules m on m.id = l.module_id where m.product_id = p.id and l.ready)
      when 'toolkit' then exists (select 1 from resources r where r.product_id = p.id)
      else exists (select 1 from bundle_items b where b.bundle_id = p.id) and not exists (
        select 1 from bundle_items b join products c on c.id = b.product_id where b.bundle_id = p.id
          and not exists (select 1 from resources r where r.product_id = c.id)
          and not exists (select 1 from lessons l join modules m on m.id = l.module_id where m.product_id = c.id and l.ready))
    end and not p.waitlist as ready
  from products p`;

export const listProducts = () => query<Product>(`${PRODUCT} where p.published order by p.position, p.title`);
export const listAllProducts = () => query<Product & { published: boolean }>(`${PRODUCT} order by p.position, p.title`);

export const countPeople = async () =>
  (await query<{ learners: number; lessonsDone: number; certificates: number }>(
    `select (select count(distinct email)::int from enrolments where revoked_at is null) as learners, (select count(*)::int from progress) as "lessonsDone", (select count(*)::int from certificates where not manual) as certificates`))[0]!;

/* ---------- Who can open what ---------- */

/** Access that hasn't been taken away and hasn't run out. `e` is the enrolments table. */
export const OPEN = "e.revoked_at is null and (e.expires_at is null or e.expires_at > now())";

/** Lines up a viewer ($1 email, $2 order) with every product they can open, including those inside a bundle. */
const GRANTS = `
  select coalesce(b.product_id, e.product_id) as product_id, e.order_id, e.created_at
  from enrolments e left join bundle_items b on b.bundle_id = e.product_id
  where e.email = $1 and ($2::text is null or e.order_id = $2 or 'acct_' || e.account = $2) and ${OPEN}
    and not exists (select 1 from users u where u.email = $1 and u.status = 'blocked')`;

/** While the database is unreachable, answer from the Google Sheet instead. If that isn't connected either, the original error stands. */
async function orSheet<T>(work: Promise<T>, fallback: () => Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (!(error instanceof DatabaseDown)) throw error;
    return fallback().catch(() => { throw error; });
  }
}

/** `path` is its address on this site, without the first slash. */
export type IssuedCertificate = { id: string; at: string; path: string; own: Own };
/** Whether people's certificates also open at their own name. Switched on by the admin once the domain is ready for it. */
const OWN = `(select case when exists (select 1 from certificates e where split_part(e.path, '/', 1) = split_part(c.path, '/', 1) and (e.issued_at, e.id) < (c.issued_at, c.id)) then 'course' else 'name' end from settings where key = 'subdomains' and value ->> 'on' = 'true')`;
export type OwnedCourse = Pick<Product, "id" | "slug" | "kind" | "format" | "track" | "title" | "thumbnail"> & {
  lessons: number; done: number; passPercent: number; next: string | null; files: number; certificate: IssuedCertificate | null;
  /** Modules whose written lessons can be downloaded as a PDF. */
  guides: { id: string; title: string }[];
  /** The lesson they last opened, and when. */
  last: string | null; lastAt: Date | null;
  /** The admin switched certificates off for this course. */
  noCertificate?: boolean;
};

export const listOwned = (viewer: Viewer) =>
  orSheet(query<OwnedCourse>(
    `with g as (${GRANTS})
     select p.id, p.slug, p.kind, p.format, p.track, p.title, p.thumbnail, p.pass_percent as "passPercent", coalesce((p.page ->> 'noCertificate')::boolean, false) as "noCertificate",
       (select count(*)::int from lessons l join modules m on m.id = l.module_id where m.product_id = p.id) as lessons,
       (select l.title from lessons l join modules m on m.id = l.module_id where m.product_id = p.id and l.ready
         and not exists (select 1 from progress x where x.lesson_id = l.id and x.email = $1) order by m.position, l.position limit 1) as next,
       (select count(*)::int from progress x join lessons l on l.id = x.lesson_id join modules m on m.id = l.module_id where m.product_id = p.id and x.email = $1) as done,
       (select count(*)::int from resources r where r.product_id = p.id) as files,
       (select jsonb_build_object('id', c.id, 'at', c.issued_at, 'path', coalesce(c.path, 'verify/' || c.id), 'own', ${OWN}) from certificates c where c.product_id = p.id and c.email = $1) as certificate,
       coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title) order by m.position) from modules m where m.product_id = p.id and exists (select 1 from lessons l where l.module_id = m.id and l.body <> '')), '[]') as guides,
       (select l.title from visits v join lessons l on l.id = v.lesson_id where v.product_id = p.id and v.email = $1) as last,
       (select v.at from visits v where v.product_id = p.id and v.email = $1) as "lastAt"
     from products p where p.id in (select product_id from g) order by "lastAt" desc nulls last, p.position`,
    [viewer.email, viewer.orderId],
  ), () => ownedFromSheet(viewer));

/**
 * Someone who has just paid has not proved the email is theirs. If that person already had notes, keep them private:
 * an order-only session sees and changes only notes written after its own order, and an unconfirmed account only those written after it was made.
 */
const OWN_NOTE = "($2::text is null or n.created_at >= coalesce((select o.created_at from orders o where o.id = $2), (select w.created_at from passwords w join users u on u.email = w.email where 'acct_' || u.id = $2)))";

/** `web` means the item opens another site instead of downloading. */
export type LearnFile = { id: string; title: string; web: boolean };
export type LearnLesson = {
  id: string; title: string; kind: LessonKind; part: string; summary: string; body: string; link: boolean; video: boolean; seconds: number | null; ready: boolean; done: boolean; note: string; files: LearnFile[];
};
export type LearnPage = {
  id: string; slug: string; kind: Product["kind"]; format: Product["format"]; track: Product["track"]; title: string; thumbnail: string; passPercent: number; certificate: IssuedCertificate | null;
  /** `guide` means the module has written lessons, which can be downloaded as a PDF. */
  modules: { id: string; title: string; guide: boolean; lessons: LearnLesson[] }[];
  files: LearnFile[];
  /** Live classes, for people who have the course. */
  live?: { title: string; at: string; link: string }[];
  /** The lesson they last opened. */
  last: string | null;
  /** The admin switched certificates off for this course. */
  noCertificate?: boolean;
  /** True while the page comes from the Google Sheet, when progress and notes can't be saved. */
  readOnly?: boolean;
};

/** Everything the learning page needs except the videos themselves, which come one at a time from /api/stream/authorize. */
export async function getLearnPage(viewer: Viewer, slug: string): Promise<LearnPage | null> {
  const [page] = await orSheet(query<LearnPage>(
    `with g as (${GRANTS})
     select p.id, p.slug, p.kind, p.format, p.track, p.title, p.thumbnail, p.pass_percent as "passPercent", coalesce((p.page ->> 'noCertificate')::boolean, false) as "noCertificate", coalesce(p.extra->'live', '[]'::jsonb) as live,
       (select jsonb_build_object('id', c.id, 'at', c.issued_at, 'path', coalesce(c.path, 'verify/' || c.id), 'own', ${OWN}) from certificates c where c.product_id = p.id and c.email = $1) as certificate,
       (select v.lesson_id from visits v where v.product_id = p.id and v.email = $1) as last,
       coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'guide', exists (select 1 from lessons l where l.module_id = m.id and l.body <> ''), 'lessons', coalesce((
         select jsonb_agg(jsonb_build_object('id', l.id, 'title', l.title, 'kind', l.kind, 'part', l.part, 'summary', l.summary, 'body', l.body, 'link', l.link <> '', 'video', l.video_id is not null, 'seconds', l.seconds, 'ready', l.ready,
           'note', coalesce((select n.body from notes n where n.lesson_id = l.id and n.email = $1 and ${OWN_NOTE}), ''),
           'done', exists (select 1 from progress x where x.lesson_id = l.id and x.email = $1),
           'files', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'web', coalesce(r.url, '') like 'https://%') order by r.position) from resources r where r.lesson_id = l.id), '[]')
         ) order by l.position) from lessons l where l.module_id = m.id), '[]')) order by m.position) from modules m where m.product_id = p.id), '[]') as modules,
       coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'web', coalesce(r.url, '') like 'https://%') order by r.position) from resources r where r.product_id = p.id and r.lesson_id is null), '[]') as files
     from products p where p.slug = $3 and p.id in (select product_id from g)`,
    [viewer.email, viewer.orderId, slug],
  ), () => pageFromSheet(viewer, slug));
  if (!page) return null;
  // A live class stays for two hours after it starts.
  return { ...page, live: page.live?.filter((c) => new Date(c.at).getTime() > Date.now() - 2 * 3_600_000).sort((a, b) => a.at.localeCompare(b.at)) };
}

export const getVideo = async (viewer: Viewer, lessonId: string) =>
  (await orSheet(query<{ video_id: string; order_id: string | null }>(
    `with g as (${GRANTS})
     select l.video_id, g.order_id from lessons l join modules m on m.id = l.module_id join g on g.product_id = m.product_id
     where l.id = $3 and l.video_id is not null order by g.created_at limit 1`,
    [viewer.email, viewer.orderId, lessonId],
  ), () => videoFromSheet(viewer, lessonId)))[0];

/** A lesson the admin marked as a free preview, on a published course. */
export const getPreview = async (lessonId: string) =>
  (await query<{ video_id: string }>(
    `select l.video_id from lessons l join modules m on m.id = l.module_id join products p on p.id = m.product_id
     where l.id = $1 and l.preview and l.video_id is not null and p.published`,
    [lessonId],
  ))[0];

export type PreviewText = { title: string; kind: LessonKind; summary: string; body: string; link: string };

/** The text of a free preview that isn't a video. */
export const getPreviewText = async (lessonId: string) =>
  (await query<PreviewText>(
    `select l.title, l.kind, l.summary, l.body, l.link from lessons l join modules m on m.id = l.module_id join products p on p.id = m.product_id
     where l.id = $1 and l.preview and l.ready and p.published`, [lessonId]))[0];

/** Returns false if the lesson isn't theirs, or if an older note needs a full sign-in to change. */
export const saveNote = async (viewer: Viewer, lessonId: string, body: string): Promise<boolean> =>
  (await query(
    `with g as (${GRANTS})
     insert into notes as n (email, lesson_id, body)
     select $1, l.id, $4 from lessons l join modules m on m.id = l.module_id where l.id = $3 and m.product_id in (select product_id from g)
     on conflict (email, lesson_id) do update set body = excluded.body, updated_at = now() where ${OWN_NOTE} returning 1`,
    [viewer.email, viewer.orderId, lessonId, body],
  )).length > 0;

export const getFile = async (viewer: Viewer, resourceId: string) =>
  (await query<{ drive_id: string | null; url: string | null; title: string; product: string }>(
    `with g as (${GRANTS}) select r.drive_id, r.url, r.title, p.title as product from resources r join products p on p.id = r.product_id where r.id = $3 and r.product_id in (select product_id from g)`,
    [viewer.email, viewer.orderId, resourceId],
  ))[0];

/** A lesson in one of their courses, whatever kind it is. */
export const getLesson = async (viewer: Viewer, lessonId: string) =>
  (await query<{ title: string; link: string; product: string }>(
    `with g as (${GRANTS}) select l.title, l.link, p.title as product from lessons l join modules m on m.id = l.module_id join products p on p.id = m.product_id
     where l.id = $3 and l.ready and p.id in (select product_id from g)`,
    [viewer.email, viewer.orderId, lessonId],
  ))[0];

/** Returns whether anything changed, or null if the lesson isn't theirs. */
export async function setDone(viewer: Viewer, lessonId: string, done: boolean): Promise<{ title: string; changed: boolean } | null> {
  const lesson = await getLesson(viewer, lessonId);
  if (!lesson) return null;
  const rows = await query(done ? "insert into progress (email, lesson_id) values ($1, $2) on conflict do nothing returning 1" : "delete from progress where email = $1 and lesson_id = $2 returning 1", [viewer.email, lessonId]);
  if (done) await studied(viewer.email);
  return { title: lesson.title, changed: rows.length > 0 };
}

/** Remembers where someone is in a course, so they can carry on from any device. Returns false if the lesson isn't theirs. */
export async function setVisit(viewer: Viewer, lessonId: string): Promise<boolean> {
  const rows = await query(
    `with g as (${GRANTS})
     insert into visits (email, product_id, lesson_id) select $1, m.product_id, l.id from lessons l join modules m on m.id = l.module_id where l.id = $3 and l.ready and m.product_id in (select product_id from g)
     on conflict (email, product_id) do update set lesson_id = excluded.lesson_id, at = now() returning 1`,
    [viewer.email, viewer.orderId, lessonId]);
  if (rows.length) await studied(viewer.email);
  return rows.length > 0;
}

/** A day of study, counted by the calendar in India. */
const studied = (email: string) => query("insert into study_days (email, day) values ($1, (now() at time zone 'Asia/Kolkata')::date) on conflict do nothing", [email]);

export type Study = { seconds: number; lessons: number; modules: number; days: string[]; today: string; orders: { id: string; title: string; amount: number; currency: string; status: string; at: Date }[]; downloads: { id: string; title: string; at: Date }[] };

/** The numbers and history on someone's dashboard. An account whose email isn't confirmed sees only what belongs to that account. */
export const getStudy = async ({ email, orderId }: Viewer) =>
  (await query<Study>(
    `with g as (${GRANTS}), p as (select l.seconds, l.module_id from progress x join lessons l on l.id = x.lesson_id join modules m on m.id = l.module_id where x.email = $1 and ($2::text is null or m.product_id in (select product_id from g)))
     select coalesce((select sum(seconds)::int from p), 0) as seconds, (select count(*)::int from p) as lessons,
       (select count(*)::int from (select module_id, count(*) as n from p group by module_id) d where d.n = (select count(*) from lessons l where l.module_id = d.module_id)) as modules,
       coalesce((select jsonb_agg(day::text order by day desc) from (select day from study_days where email = $1 and ($2::text is null or day >= (select created_at::date from passwords where email = $1)) order by day desc limit 400) s), '[]') as days,
       (now() at time zone 'Asia/Kolkata')::date::text as today,
       coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'title', o.title, 'amount', o.amount, 'currency', o.currency, 'status', o.status, 'at', coalesce(o.paid_at, o.created_at)) order by o.created_at desc) from orders o where o.email = $1 and o.status <> 'created' and ($2::text is null or 'acct_' || o.account = $2)), '[]') as orders,
       coalesce((select jsonb_agg(d order by d.at desc) from (select target_id as id, max(target_title) as title, max(at) as at from events where email = $1 and $2::text is null and type = 'PRODUCT_DOWNLOAD' group by target_id order by max(at) desc limit 12) d), '[]') as downloads`, [email, orderId]))[0]!;

export type Guide = { course: string; module: string; number: number; lessons: { title: string; summary: string; body: string; kind: LessonKind; seconds: number | null }[] };

/** The written lessons of one module, for the PDF study guide. */
export const getGuide = async (viewer: Viewer, moduleId: string) =>
  (await query<Guide>(
    `with g as (${GRANTS})
     select p.title as course, m.title as module, m.position + 1 as number,
       (select jsonb_agg(jsonb_build_object('title', l.title, 'summary', l.summary, 'body', l.body, 'kind', l.kind, 'seconds', l.seconds) order by l.position) from lessons l where l.module_id = m.id and l.body <> '') as lessons
     from modules m join products p on p.id = m.product_id
     where m.id = $3 and p.id in (select product_id from g) and exists (select 1 from lessons l where l.module_id = m.id and l.body <> '')`,
    [viewer.email, viewer.orderId, moduleId]))[0];

/* ---------- Orders ---------- */

export type Answer = { q: string; a: string };
export const saveOrder = (o: { id: string; productId: string; title: string; email: string; amount: number; currency: string; country: string | null; account?: string | null; coupon?: string | null; source?: string; bumpId?: string | null; name?: string; phone?: string; answers?: Answer[] }) =>
  query("insert into orders (id, product_id, title, email, amount, currency, country, account, coupon, source, bump_id, name, phone, answers) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb)", [o.id, o.productId, o.title, o.email, o.amount, o.currency, o.country, o.account ?? null, o.coupon ?? null, o.source ?? "", o.bumpId ?? null, o.name ?? "", o.phone ?? "", JSON.stringify(o.answers ?? [])]);

/** Whether someone already has a product. `theirs` is false when it is under their email but this session hasn't shown it is theirs. */
export async function hasProduct(viewer: Viewer, productId: string): Promise<{ theirs: boolean } | null> {
  const [row] = await query<{ held: boolean; theirs: boolean }>(
    `with g as (${GRANTS}) select exists (select 1 from enrolments e where e.email = $1 and e.product_id = $3 and ${OPEN}) as held, exists (select 1 from g where product_id = $3) as theirs`, [viewer.email, viewer.orderId, productId]);
  return row!.theirs ? { theirs: true } : row!.held ? { theirs: false } : null;
}

/** `slug` and `kind` are null for a payment made through a payment link. */
export type PaidOrder = { account: string | null; id: string; email: string; title: string; slug: string | null; kind: string | null; extra: Extra; amount: number; currency: string; status: string; paymentId: string | null };

export const getOrder = async (id: string) =>
  (await query<PaidOrder>("select o.id, o.email, o.title, o.amount, o.currency, o.status, o.account, o.payment_id as \"paymentId\", p.slug, p.kind, coalesce(p.extra, (select jsonb_build_object('thanks', l.thanks) from pay_links l where l.id = o.link_id), '{}') as extra from orders o left join products p on p.id = o.product_id where o.id = $1", [id]))[0];

/** When access bought today ends, or null if it doesn't. */
const UNTIL = (product: string) => `(select now() + make_interval(days => (x.page ->> 'days')::int) from products x where x.id = ${product}::uuid)`;

/** Opens a free product for someone who is signed in. It is recorded as a paid order of 0, so it appears with the others. */
export async function enrolFree(email: string, slug: string, country: string | null, account: string | null = null): Promise<{ id: string; title: string; kind: string; isNew: boolean } | "removed" | "theirs" | null> {
  return tx(async (run) => {
    const [product] = await run<{ id: string; title: string; kind: string }>("select id, title, kind from products where slug = $1 and published and not waitlist and price_inr = 0 and price_usd = 0", [slug]);
    if (!product) return null;
    const [had] = await run<{ open: boolean; account: string | null }>(`select ${OPEN} as open, e.account from enrolments e where e.email = $1 and e.product_id = $2`, [email, product.id]);
    // If the admin removed this person, a free product doesn't let them back in.
    if (had?.open && account && had.account !== account) return "theirs"; // opened by this email before the account was made
    if (had) return had.open ? { ...product, isNew: false } : "removed";
    const orderId = `free_${crypto.randomUUID()}`;
    await run("insert into orders (id, product_id, title, email, amount, currency, country, status, paid_at, account) values ($1,$2,$3,$4,0,'INR',$5,'paid',now(),$6)", [orderId, product.id, product.title, email, country, account]);
    await run(`insert into enrolments (email, product_id, source, order_id, account, expires_at) values ($1,$2,'order',$3,$4,${UNTIL("$2")}) on conflict (email, product_id) do nothing`, [email, product.id, orderId, account]);
    return { ...product, isNew: true };
  });
}

/**
 * Marks an order paid and opens the product. The buyer's browser and Razorpay's webhook both call this; only the first does anything.
 * If this email already has the product, that access stays as it is. Otherwise anyone could pay with someone's email to open their account, or refund it to lock them out.
 */
export async function fulfil(orderId: string, paymentId: string): Promise<boolean> {
  const rows = await query(
    `with paid as (update orders set status = 'paid', payment_id = $2, paid_at = now() where id = $1 and status = 'created' returning id, email, product_id, account, bump_id)
     , person as (insert into users (email, country) select o.email, o.country from orders o join paid on paid.id = o.id on conflict do nothing)
     , things as (select id, email, account, product_id from paid union select id, email, account, bump_id from paid where bump_id is not null)
     insert into enrolments as e (email, product_id, source, order_id, account, expires_at) select t.email, t.product_id, 'order', t.id, t.account, ${UNTIL("t.product_id")} from things t
     on conflict (email, product_id) do update set source = case when ${OPEN} then e.source else 'order' end, order_id = case when ${OPEN} then e.order_id else excluded.order_id end, account = case when ${OPEN} then coalesce(e.account, excluded.account) else excluded.account end,
       expires_at = case when ${OPEN} then e.expires_at else excluded.expires_at end, revoked_at = null returning id`,
    [orderId, paymentId],
  );
  return rows.length > 0;
}

/** Marks a payment made through a payment link as paid. There is nothing to open. */
export const fulfilLink = async (orderId: string, paymentId: string) =>
  (await query("update orders set status = 'paid', payment_id = $2, paid_at = now() where id = $1 and status = 'created' and product_id is null returning id", [orderId, paymentId])).length > 0;

/**
 * Closes what a refunded payment opened, unless the same person has another paid order for it that still has time left.
 * The order is matched by its own ID too, because a payment can be refunded before we ever heard that it succeeded.
 */
export const refund = (orderId: string, paymentId: string) =>
  query(
    `with o as (update orders set status = 'refunded', payment_id = $2 where payment_id = $2 or (id = $1 and payment_id is null) returning id)
     , held as (select e.id, other.id as other, other.until from enrolments e left join lateral (
         select p.id, p.paid_at + make_interval(days => (x.page ->> 'days')::int) as until from orders p join products x on x.id = e.product_id
         where p.email = e.email and e.product_id in (p.product_id, p.bump_id) and p.status = 'paid' and p.id not in (select id from o) and (x.page ->> 'days' is null or p.paid_at + make_interval(days => (x.page ->> 'days')::int) > now())
         order by p.paid_at desc limit 1) other on true where e.order_id in (select id from o) and e.revoked_at is null)
     update enrolments e set order_id = coalesce(held.other, e.order_id), revoked_at = case when held.other is null then now() end, expires_at = case when held.other is null then e.expires_at else held.until end from held where e.id = held.id`,
    [orderId, paymentId],
  );

/* ---------- Certificates ---------- */

/** Six random digits, so a number says nothing about how many there are. Certificates from before have a longer ID, which still works. */
const newNumber = () => String(randomInt(100_000, 1_000_000));

/** Enough lessons are done. */
const ENOUGH = `p.kind = 'course' and not coalesce((p.page ->> 'noCertificate')::boolean, false) and p.id in (select product_id from g) and exists (select 1 from lessons l join modules m on m.id = l.module_id where m.product_id = p.id)
  and (select count(*) from progress where email = $1 and lesson_id in (select l.id from lessons l join modules m on m.id = l.module_id where m.product_id = p.id)) * 100
    >= (select count(*) from lessons l join modules m on m.id = l.module_id where m.product_id = p.id) * p.pass_percent`;
/** The earliest moment someone could have gone through the lessons they ticked: twice as fast as the videos play, with some room, counted from when they got the course. */
const REAL = `(select min(g.created_at) from g where g.product_id = p.id) + make_interval(secs => 0.4 * coalesce((select sum(l.seconds) from progress x join lessons l on l.id = x.lesson_id join modules m on m.id = l.module_id where x.email = $1 and m.product_id = p.id), 0))`;
/** When a certificate opens for someone who ticked lessons faster than they can be watched. Null if that isn't what is missing. */
export const certificateOpens = async (viewer: Viewer, productId: string) =>
  (await query<{ at: Date }>(`with g as (${GRANTS}) select ${REAL} as at from products p where p.id = $3 and ${REAL} > now() and ${ENOUGH}`, [viewer.email, viewer.orderId, productId]))[0]?.at ?? null;

const EARNED = `${ENOUGH} and ${REAL} <= now()`;


/** The course this lesson belongs to, once enough of it is done and while it has no certificate yet. */
export const passedCourse = async (viewer: Viewer, lessonId: string) =>
  (await query<{ id: string }>(
    `with g as (${GRANTS}) select p.id from products p where p.id = (select m.product_id from lessons l join modules m on m.id = l.module_id where l.id = $3) and ${EARNED}
       and not exists (select 1 from certificates c where c.email = $1 and c.product_id = p.id)`,
    [viewer.email, viewer.orderId, lessonId]))[0]?.id ?? null;

/**
 * Needs the course's share of lessons done, counting lessons still to be uploaded. Asking again returns the first one, with the name it was issued in.
 * With `byAdmin`, the admin vouches for the student instead, who still needs access to the course. Its percent is saved as 0, so its page doesn't claim something we didn't measure.
 */
export async function issueCertificate(viewer: Viewer, productId: string, name: string, byAdmin = false): Promise<{ id: string; isNew: boolean } | null> {
  const [course] = await query<{ title: string; slug: string; percent: number }>(
    `with g as (${GRANTS}) select p.title, p.slug, ${byAdmin ? "0" : "p.pass_percent"} as percent from products p where p.id = $3 and ${byAdmin ? "p.kind = 'course' and p.id in (select product_id from g)" : EARNED}`, [viewer.email, viewer.orderId, productId]);
  if (!course) return null;
  const [had] = await query<{ id: string }>("select id from certificates where email = $1 and product_id = $2", [viewer.email, productId]);
  if (had) return { id: had.id, isNew: false };
  const id = await addCertificate({ email: viewer.email, name: (!byAdmin && (await nameOnCertificates(viewer))) || name, productId, title: course.title, slug: course.slug, percent: course.percent });
  return id ? { id, isNew: true } : issueCertificate(viewer, productId, name, byAdmin); // two requests at once: the other one made it
}

/** The name someone gave for their first certificate. It is asked for once, and every later certificate carries the same one. */
export const nameOnCertificates = async (viewer: Viewer) => (await query<{ name: string }>("select name from certificates where email = $1 and not manual order by issued_at limit 1", [viewer.email]))[0]?.name ?? null;

/** About 250 bytes for each certificate: the picture and the PDF are drawn again whenever someone asks for them. Null if this person already has one for the course. */
async function addCertificate(c: { email: string; name: string; productId: string | null; title: string; slug: string; percent: number; at?: string }): Promise<string | null> {
  for (let attempt = 1; attempt < 12; attempt++) {
    const id = newNumber();
    // Two people can share a name, so the second Asha Rao gets asha-rao-2. One person's certificates stay under one name.
    const path = certificatePath(c.name, c.slug, id, attempt === 1 ? "" : attempt < 7 ? String(attempt) : newNumber());
    const [row] = await query<{ id: string }>(
      `insert into certificates (id, email, name, product_id, title, path, percent, manual, issued_at) select $1, $2::text, $3, $4::uuid, $5, $6::text, $7::int, $4::uuid is null, coalesce($8::timestamptz, now())
       where not exists (select 1 from certificates x where x.old_path = $6 or (split_part(x.path, '/', 1) = split_part($6, '/', 1) and (x.email <> $2 or x.email = ''))) on conflict do nothing returning id`,
      [id, c.email, c.name, c.productId, c.title, path, c.percent, c.at ?? null]);
    if (row) return id;
    if (c.productId && (await query("select 1 from certificates where email = $1 and product_id = $2", [c.email, c.productId])).length) return null;
  }
  throw new Error("No free address for this certificate.");
}

/** A certificate the admin makes by hand, for anyone and any course. It doesn't need an account. */
export async function makeCertificate(name: string, title: string, day: string): Promise<string> {
  const id = (await addCertificate({ email: "", name, productId: null, title, slug: slugOf(title) || "certificate", percent: 0, at: `${day}T12:00:00+05:30` }))!;
  await log(`Made a certificate for ${name}`, id);
  return id;
}

/** Its number stops working at once. A student who earned it can then enter their name again. */
export async function deleteCertificate(id: string): Promise<boolean> {
  const [gone] = await query<{ name: string }>("delete from certificates where id = $1 returning name", [id]);
  if (gone) await log(`Deleted the certificate of ${gone.name}`, id);
  return Boolean(gone);
}

export type AdminCertificate = { id: string; name: string; title: string; email: string; issued_at: Date; path: string | null; own: Own; manual: boolean };
export const listCertificates = (search: string) =>
  query<AdminCertificate>(`select c.id, c.name, c.title, c.email, c.issued_at, c.path, c.manual, ${OWN} as own from certificates c where $1 = '' or c.name ilike '%' || $1 || '%' or c.email = lower($1) or c.id = upper(ltrim($1, '#')) order by c.issued_at desc limit 200`, [search]);

const CERTIFICATE = `select c.id, c.email, c.name, c.title, c.issued_at, c.path, c.old_path, c.percent, ${OWN} as own, c.manual or exists (
     select 1 from enrolments e left join bundle_items b on b.bundle_id = e.product_id
     where e.email = c.email and e.revoked_at is null and c.product_id in (e.product_id, b.product_id)) as valid
   from certificates c`;
export type CertificateRow = { id: string; email: string; name: string; title: string; issued_at: Date; path: string | null; old_path: string | null; percent: number; own: Own; valid: boolean };
export const getCertificate = async (id: string) => (await query<CertificateRow>(`${CERTIFICATE} where c.id = $1`, [id]))[0];
export const getCertificateAt = async (path: string) => (await query<CertificateRow>(`${CERTIFICATE} where c.path = $1 or c.old_path = $1 order by c.path = $1 desc limit 1`, [path]))[0];
/** Everything issued to one person, by the first part of its address, oldest first. */
export const getCertificatesOf = async (person: string) => (await query<CertificateRow>(`${CERTIFICATE} where split_part(c.path, '/', 1) = $1 order by c.issued_at, c.id limit 50`, [person])).filter((c) => c.valid);

/* ---------- Sign-in codes ---------- */

export const saveCode = (email: string, hash: string) =>
  query(
    `insert into login_codes (email, code_hash, expires_at) values ($1, $2, now() + interval '10 minutes')
     on conflict (email) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0`,
    [email, hash],
  );

/** Counts the attempt before checking it, so guesses sent at the same moment cannot slip past the limit of five. */
export async function checkCode(email: string, hash: string): Promise<boolean> {
  const [row] = await query<{ code_hash: string }>("update login_codes set attempts = attempts + 1 where email = $1 and attempts < 5 and expires_at > now() returning code_hash", [email]);
  if (row?.code_hash !== hash) return false;
  return (await query("delete from login_codes where email = $1 and code_hash = $2 returning email", [email, hash])).length > 0;
}

export const saveLead = (email: string, interest: string) => query("insert into leads (email, interest) values ($1, $2) on conflict do nothing", [email, interest]);

export type Member = { email: string; name: string; phone?: string; profession: string; category?: string };
/** Joining again updates what we know about someone, but only for the person themselves: anyone can type an email. */
export const saveMember = (m: Member, themselves: boolean) => query(
  "insert into community_members (email, name, phone, profession, category) values ($1,$2,$3,$4,$5) on conflict (email) do update set name = excluded.name, phone = excluded.phone, profession = excluded.profession, category = excluded.category where $6::boolean",
  [m.email, m.name, m.phone ?? "", m.profession, m.category ?? "", themselves]);

/* ---------- Admin ---------- */

export type EditorLesson = { key?: string; id: string | null; title: string; kind: LessonKind; part: string; video: string; summary: string; body: string; link: string; seconds: number | null; preview: boolean; files: EditorFile[] };
/** `link` is a bare Drive ID, or an https address for something outside Drive. */
export type EditorFile = { id: string | null; title: string; link: string };
export type EditorProduct = {
  id: string; updatedAt: string; slug: string; kind: Product["kind"]; format: Product["format"]; track: Product["track"]; title: string; formerly: string; summary: string;
  level: Product["level"]; thumbnail: string; priceInr: number; priceUsd: number; pricePpp: number | null; saleInr: number | null; saleUsd: number | null; waitlist: boolean; passPercent: number; featured: boolean; presell: boolean; hidden: boolean; autoPrice: boolean; fixed: Record<string, number>; zonePrices: Partial<Record<string, number>>; page: PageWords; extra: Extra;
  outcomes: string[]; tools: string[]; needs: string[]; published: boolean; includes: string[];
  modules: { id: string | null; title: string; handsOn: boolean; lessons: EditorLesson[] }[];
  files: EditorFile[];
};

export const getForEditing = async (id: string) =>
  (await query<EditorProduct>(
    `select p.id, p.updated_at::text as "updatedAt", p.slug, p.kind, p.format, p.track, p.title, p.formerly, p.summary, p.level, p.thumbnail,
       p.price_inr::float8 as "priceInr", p.price_usd::float8 as "priceUsd", p.price_ppp::float8 as "pricePpp", p.sale_inr::float8 as "saleInr", p.sale_usd::float8 as "saleUsd", p.waitlist, p.pass_percent as "passPercent", p.featured, p.presell, p.hidden, p.auto_price as "autoPrice", p.fixed, p.zone_prices as "zonePrices", p.page, p.extra, p.outcomes, p.tools, p.needs, p.published,
       coalesce((select jsonb_agg(product_id) from bundle_items where bundle_id = p.id), '[]') as includes,
       coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'handsOn', m.hands_on, 'lessons', coalesce((
         select jsonb_agg(jsonb_build_object('id', l.id, 'title', l.title, 'kind', l.kind, 'part', l.part, 'video', coalesce(l.video_id, ''), 'summary', l.summary, 'body', l.body, 'link', l.link, 'seconds', l.seconds, 'preview', l.preview, 'files',
           coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'link', coalesce(r.drive_id, r.url)) order by r.position) from resources r where r.lesson_id = l.id), '[]')
         ) order by l.position) from lessons l where l.module_id = m.id), '[]')) order by m.position) from modules m where m.product_id = p.id), '[]') as modules,
       coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'link', coalesce(r.drive_id, r.url)) order by r.position) from resources r where r.product_id = p.id and r.lesson_id is null), '[]') as files
     from products p where p.id = $1`,
    [id],
  ))[0];

/** Saves a product and its whole syllabus together, or not at all. IDs are kept, so students keep their progress. */
export async function saveProduct(p: EditorProduct): Promise<"saved" | "stale" | "missing" | "slug"> {
  return tx(async (run) => {
    const [current] = await run<{ stamp: string; kind: string }>("select updated_at::text as stamp, kind from products where id = $1 for update", [p.id]);
    if (!current) return "missing";
    if (current.stamp !== p.updatedAt) return "stale";
    // Buyers of a bundle get in through what it contains, so changing what it is would shut them out.
    if (current.kind !== p.kind && [current.kind, p.kind].includes("bundle") && (await run("select 1 from enrolments where product_id = $1 limit 1", [p.id])).length)
      throw new Problem(409, "People already have this, so it can't change to or from a bundle. They would lose what they have. Make a new product instead.", { field: "kind" });
    if ((await run("select 1 from products where slug = $1 and id <> $2", [p.slug, p.id])).length) return "slug";

    // Links people already shared lead to the new address.
    await run("insert into slugs (old, product_id) select slug, id from products where id = $1 and slug <> $2 on conflict (old) do update set product_id = excluded.product_id", [p.id, p.slug]);
    await run("delete from slugs where old = $1", [p.slug]);

    await run(
      `update products set slug=$2, kind=$3, track=$4, title=$5, formerly=$6, summary=$7, level=$8, thumbnail=$9, price_inr=$10, price_usd=$11, price_ppp=$12,
         outcomes=$13::jsonb, tools=$14::jsonb, needs=$15::jsonb, published=$16, format=$17, sale_inr=$18, sale_usd=$19, waitlist=$20, pass_percent=$21, featured=$22, presell=$23, hidden=$24, auto_price=$25, fixed=$26::jsonb, page=$27::jsonb, zone_prices=$28::jsonb, extra=$29::jsonb, updated_at=now() where id=$1`,
      [p.id, p.slug, p.kind, p.track, p.title, p.formerly, p.summary, p.level, p.thumbnail, p.priceInr, p.priceUsd, p.pricePpp,
        JSON.stringify(p.outcomes), JSON.stringify(p.tools), JSON.stringify(p.needs), p.published, p.kind === "toolkit" ? p.format : null, p.saleInr, p.saleUsd, p.waitlist, p.passPercent, p.featured, p.presell, p.hidden, p.autoPrice, JSON.stringify(p.fixed), JSON.stringify(p.page), JSON.stringify(p.zonePrices), JSON.stringify(p.extra)],
    );

    // Only reuse an ID that already belongs to this product. Anything else is treated as new.
    const owned = new Set((await run<{ id: string }>(
      `select id from modules where product_id = $1 union all select l.id from lessons l join modules m on m.id = l.module_id where m.product_id = $1
       union all select id from resources where product_id = $1`, [p.id])).map((row) => row.id));
    const keep = (id: string | null) => (id && owned.delete(id) ? id : crypto.randomUUID());
    const modules = p.modules.map((m, position) => ({ id: keep(m.id), title: m.title, hands_on: m.handsOn, position }));
    const lessons = p.modules.flatMap((m, i) => m.lessons.map((l, position) => ({ id: keep(l.id), module_id: modules[i]!.id, title: l.title, kind: l.kind, part: l.part, video_id: l.video || null, summary: l.summary, body: l.body, link: l.link,
      seconds: l.video ? l.seconds : null, preview: l.preview, ready: Boolean(l.video || l.body || l.link || l.files.length), position, files: l.files })));
    const place = (link: string) => (/^(https:\/\/|upload:)/.test(link) ? { drive_id: null, url: link } : { drive_id: link, url: null });
    const files = [
      ...p.files.map((f, position) => ({ id: keep(f.id), lesson_id: null as string | null, title: f.title, ...place(f.link), position })),
      ...lessons.flatMap((l) => l.files.map((f, position) => ({ id: keep(f.id), lesson_id: l.id, title: f.title, ...place(f.link), position }))),
    ];

    await run(
      `insert into modules (id, product_id, title, hands_on, position) select id, $1, title, hands_on, position from jsonb_to_recordset($2::jsonb) as t(id uuid, title text, hands_on boolean, position int)
       on conflict (id) do update set title = excluded.title, hands_on = excluded.hands_on, position = excluded.position`, [p.id, JSON.stringify(modules)]);
    await run(
      `insert into lessons (id, module_id, title, kind, part, video_id, summary, body, link, seconds, preview, ready, position) select id, module_id, title, kind, part, video_id, summary, body, link, seconds, preview, ready, position
       from jsonb_to_recordset($1::jsonb) as t(id uuid, module_id uuid, title text, kind text, part text, video_id text, summary text, body text, link text, seconds int, preview boolean, ready boolean, position int)
       on conflict (id) do update set module_id = excluded.module_id, title = excluded.title, kind = excluded.kind, part = excluded.part, video_id = excluded.video_id, summary = excluded.summary, body = excluded.body, link = excluded.link,
         seconds = excluded.seconds, preview = excluded.preview, ready = excluded.ready, position = excluded.position`, [JSON.stringify(lessons.map((l) => ({ ...l, files: undefined })))]);
    await run("delete from resources where product_id = $1", [p.id]);
    await run(
      `insert into resources (id, product_id, lesson_id, title, drive_id, url, position) select id, $1, lesson_id, title, drive_id, url, position
       from jsonb_to_recordset($2::jsonb) as t(id uuid, lesson_id uuid, title text, drive_id text, url text, position int)`, [p.id, JSON.stringify(files)]);
    // Whatever was not claimed above has been removed in the editor.
    const removed = JSON.stringify([...owned]);
    await run("delete from lessons where id in (select value::uuid from jsonb_array_elements_text($1::jsonb))", [removed]);
    await run("delete from modules where id in (select value::uuid from jsonb_array_elements_text($1::jsonb))", [removed]);

    await run("delete from bundle_items where bundle_id = $1", [p.id]);
    if (p.kind === "bundle")
      await run("insert into bundle_items (bundle_id, product_id) select $1, id from products where kind <> 'bundle' and id in (select value::uuid from jsonb_array_elements_text($2::jsonb))", [p.id, JSON.stringify(p.includes)]);
    await log(`Saved ${p.title}`, `${lessons.length} lessons, ${files.length} files`, run);
    return "saved";
  });
}

export async function createProduct(kind: Product["kind"], title: string, format: Product["format"] = null): Promise<string> {
  const base = title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || kind;
  const [row] = await query<{ id: string }>(
    `insert into products (slug, kind, title, format, level, price_inr, price_usd, position)
     select case when exists (select 1 from products where slug = $1) then $1 || '-' || substr(gen_random_uuid()::text, 1, 4) else $1 end, $2, $3, $4, 'Beginner', 499, 19, coalesce(max(position), 0) + 1 from products
     returning id`, [base, kind, title, format]);
  await log(`Created ${title}`, kind);
  return row!.id;
}

/** Anything a student has bought or been given, also as part of a bundle, cannot be deleted. Nor can something a person may be paying for right now. Unpublish it instead. */
export async function deleteProduct(id: string): Promise<boolean> {
  return tx(async (run) => {
    if ((await run(`select 1 from enrolments where product_id = $1 union all select 1 from orders where $1 in (product_id, bump_id) and (status <> 'created' or created_at > now() - interval '3 days')
      union all select 1 from bundle_items b join enrolments e on e.product_id = b.bundle_id where b.product_id = $1 union all select 1 from certificates where product_id = $1 limit 1`, [id])).length) return false;
    await run("delete from orders where product_id = $1", [id]);
    const [gone] = await run<{ title: string }>("delete from products where id = $1 returning title", [id]);
    if (gone) await log(`Deleted ${gone.title}`, id, run);
    return Boolean(gone);
  });
}

export async function setPublished(id: string, published: boolean) {
  const [row] = await query<{ title: string }>("update products set published = $2, updated_at = now() where id = $1 returning title", [id, published]);
  if (row) await log(`${published ? "Published" : "Unpublished"} ${row.title}`, id);
  return Boolean(row);
}

/** Courses and products are ordered in separate lists but share one order on the site, so the ones sent here only swap places with each other. */
export const reorder = (ids: string[]) =>
  query(
    `with a as (select id, row_number() over (order by position, title) as n from products), g as (select value::uuid as id, k from jsonb_array_elements_text($1::jsonb) with ordinality t(value, k)),
       s as (select n, row_number() over (order by n) as k from a where id in (select id from g))
     update products p set position = x.n from (select g.id, s.n from g join s on s.k = g.k union all select id, n from a where id not in (select id from g)) x where p.id = x.id`, [JSON.stringify(ids)]);

export type AdminOrder = { id: string; title: string; email: string; amount: number; currency: string; country: string | null; payment_id: string | null; status: string; created_at: Date; name: string; phone: string; answers: { q: string; a: string }[]; link: boolean };
export const listOrders = (search: string) =>
  query<AdminOrder>("select id, title, email, amount, currency, country, payment_id, status, created_at, name, phone, answers, link_id is not null as link from orders where status <> 'created' and ($1 = '' or email like '%' || $1 || '%' or payment_id = $1 or id = $1 or lower(name) like '%' || lower($1) || '%' or title ilike '%' || $1 || '%') order by created_at desc limit 200", [search]);

export type Person = {
  /** True for an account made with an email and password that nobody has checked. */
  unconfirmed: boolean;
  id: string | null; email: string; name: string; avatar: string; provider: string; country: string | null; currency: string | null; profession: string | null; detail: string | null; phone: string | null; login_count: number; joined_at: Date | null; last_login: Date | null; blocked: boolean;
  access: { id: string; kind: Product["kind"]; title: string; source: string; orderId: string | null; revoked: boolean; lessons: number; done: number; certificate: string | null }[];
};

/** Everyone who has signed in, plus anyone given access who hasn't signed in yet. */
export const listPeople = (search: string) =>
  query<Person>(
    `select u.id, coalesce(u.email, e.email) as email, coalesce(u.name, '') as name, coalesce(u.avatar, '') as avatar, coalesce(u.provider, '') as provider, u.country, u.currency, u.profession, u.detail, u.phone,
       coalesce(u.login_count, 0) as login_count, u.joined_at, u.last_login, coalesce(u.status = 'blocked', false) as blocked, exists (select 1 from passwords w where w.email = u.email and not w.verified) as unconfirmed, coalesce(e.access, '[]') as access
     from users u full join (
       select n.email, max(n.created_at) as latest, jsonb_agg(jsonb_build_object('id', n.id, 'kind', p.kind, 'title', p.title, 'source', n.source, 'orderId', n.order_id, 'revoked', n.revoked_at is not null or coalesce(n.expires_at < now(), false),
         'lessons', (select count(*) from lessons l join modules m on m.id = l.module_id where m.product_id = p.id), 'done', (select count(*) from progress x join lessons l on l.id = x.lesson_id join modules m on m.id = l.module_id where m.product_id = p.id and x.email = n.email),
         'certificate', (select c.id from certificates c where c.product_id = p.id and c.email = n.email)) order by n.created_at) as access
       from enrolments n join products p on p.id = n.product_id group by n.email) e on e.email = u.email
     where $1 = '' or coalesce(u.email, e.email) like '%' || $1 || '%' or lower(u.name) like '%' || $1 || '%'
     order by greatest(u.last_login, e.latest) desc nulls last limit 200`, [search]);

export async function setBlocked(userId: string, blocked: boolean) {
  const [row] = await query<{ email: string }>("update users set status = case when $2 then 'blocked' else 'active' end where id = $1 returning email", [userId, blocked]);
  if (row) await log(`${blocked ? "Blocked" : "Unblocked"} ${row.email}`, userId);
  return Boolean(row);
}

export async function grant(email: string, productId: string) {
  await query("insert into users (email) select $1 where exists (select 1 from products where id = $2) on conflict do nothing", [email, productId]);
  const rows = await query(// If they already have an account, this is for that account, so it opens even when the email isn't confirmed.
    "insert into enrolments (email, product_id, source, account) select $1, id, 'admin', (select u.id from users u join passwords w on w.email = u.email where u.email = $1) from products where id = $2 on conflict (email, product_id) do update set revoked_at = null, expires_at = null, account = coalesce(enrolments.account, excluded.account) returning id", [email, productId]);
  if (rows.length) await log(`Gave access to ${email}`, productId);
  return rows.length > 0;
}

/** For a student who finished in some other way, such as a live class. Null if the access is closed or isn't to a course. */
export async function issueByAdmin(enrolmentId: string, name: string): Promise<{ id: string; isNew: boolean } | null> {
  const [row] = await query<{ email: string; product_id: string }>("select email, product_id from enrolments where id = $1 and revoked_at is null", [enrolmentId]);
  const issued = row && (await issueCertificate({ email: row.email, orderId: null }, row.product_id, name, true));
  if (issued?.isNew) await log(`Issued a certificate to ${row!.email}`, issued.id);
  return issued || null;
}

export async function setFeatured(id: string, featured: boolean) {
  const [row] = await query<{ title: string }>("update products set featured = $2, updated_at = now() where id = $1 returning title", [id, featured]);
  if (row) await log(`${featured ? "Featured" : "Stopped featuring"} ${row.title}`, id);
  return Boolean(row);
}

export async function setRevoked(enrolmentId: string, revoked: boolean) {
  const [row] = await query<{ email: string }>("update enrolments set revoked_at = case when $2 then now() end, expires_at = case when $2 or expires_at > now() then expires_at end where id = $1 returning email", [enrolmentId, revoked]);
  if (row) await log(`${revoked ? "Removed" : "Restored"} access for ${row.email}`, enrolmentId);
  return Boolean(row);
}

/** What has happened lately, with nothing that says who did it. `place` is a city, as the host reported it. */
export type Pulse = { type: "FREE_ENROLL" | "PURCHASE_SUCCESS" | "CERTIFICATE_ISSUED" | "LESSON_COMPLETE"; title: string; place: string; at: Date };
export const listPulse = () =>
  query<Pulse>(
    `select type, target_title as title, coalesce(meta ->> 'city', '') as place, at from events
     where type in ('FREE_ENROLL', 'PURCHASE_SUCCESS', 'CERTIFICATE_ISSUED', 'LESSON_COMPLETE') and at > now() - interval '7 days' order by (type <> 'LESSON_COMPLETE') desc, at desc limit 20`);

export const listMembers = () => query<Required<Member> & { created_at: Date }>("select email, name, phone, profession, category, created_at from community_members order by created_at desc limit 5000");
export const listLeads = () => query<{ email: string; interest: string; created_at: Date }>("select email, interest, created_at from leads order by created_at desc limit 5000");
export const listLog = () => query<{ action: string; detail: string; who: string; at: Date }>("select action, detail, who, at from admin_log order by id desc limit 30");
export const log = async (action: string, detail: string, run = query, by?: string) => run("insert into admin_log (action, detail, who) values ($1, $2, $3)", [action, detail, by ?? (await who())]);

/* ---------- Pictures uploaded in the admin panel ---------- */

export const saveImage = async (type: string, data: Buffer) => (await query<{ id: string }>("insert into images (type, data) values ($1, $2) returning id", [type, data]))[0]!.id;
export const getImage = async (id: string) => (await query<{ type: string; data: Uint8Array }>("select type, data from images where id = $1", [id]))[0];
