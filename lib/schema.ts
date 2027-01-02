/**
 * The Google Sheet mirrors these tables. Every change leaves a note in sheet_queue in the same transaction, so a change can't be saved and then forgotten.
 * lib/sheet.ts sends the queue. Each statement stays on one line, because lib/db.ts splits this file at line ends.
 */
const watch = (table: string, name: string, call: string) =>
  `drop trigger if exists ${name} on ${table};\ncreate trigger ${name} after insert or update or delete on ${table} for each row execute function ${call};`;

const QUEUE = [
  "create or replace function queue_row() returns trigger language plpgsql set search_path = public as $$ declare r jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end; begin insert into sheet_queue (tab, key) values (tg_argv[0], r ->> 'id') on conflict (tab, key) do update set queued_at = clock_timestamp(); return null; end $$;",
  "create or replace function queue_user() returns trigger language plpgsql set search_path = public as $$ begin insert into sheet_queue (tab, key) select 'Users_Log', u.id::text from users u where u.email = case when tg_op = 'DELETE' then old.email else new.email end on conflict (tab, key) do update set queued_at = clock_timestamp(); return null; end $$;",
  watch("users", "sheet_users", "queue_row('Users_Log')"),
  watch("enrolments", "sheet_enrolments", "queue_user()"),
  watch("progress", "sheet_progress", "queue_user()"),
  watch("certificates", "sheet_certificates", "queue_user()"),
  watch("events", "sheet_events", "queue_row('Site_Log')"),
  watch("products", "sheet_courses", "queue_row('Courses_Catalog')"),
  watch("products", "sheet_products", "queue_row('Digital_Products')"),
  watch("lessons", "sheet_lessons", "queue_row('Course_Curriculum')"),
  watch("orders", "sheet_orders", "queue_row('Orders_Revenue')"),
  watch("site_versions", "sheet_site", "queue_row('Site_Content')"),
].join("\n");

/**
 * Notes in `events` what happens in other tables, so nothing that runs by itself is missed. A failure here never stops the change it is noting.
 * `when` picks which changes count.
 */
const keep = (table: string, on: string, when = "true") => `drop trigger if exists keep_${table} on ${table};\ncreate trigger keep_${table} after ${on} on ${table} for each row when (${when}) execute function keep_log();`;
const done = (...status: string[]) => `new.status is distinct from old.status and new.status in (${status.map((s) => `'${s}'`).join(", ")})`;
const LOG = [
  "create or replace function keep_log() returns trigger language plpgsql set search_path = public as $$ declare r jsonb := to_jsonb(new); s text := to_jsonb(new) ->> 'status'; what text; who text := coalesce(to_jsonb(new) ->> 'email', ''); about text := ''; more jsonb := '{}'; good boolean := true; begin case tg_table_name when 'admin_log' then what := 'ADMIN'; who := r ->> 'who'; about := r ->> 'action'; if about <> 'Signed in' and r ->> 'detail' !~ '^[0-9a-f-]{30,}$' then more := jsonb_build_object('detail', left(r ->> 'detail', 300)); end if; when 'orders' then what := 'REFUND'; about := r ->> 'title'; more := jsonb_build_object('payment', r ->> 'payment_id'); when 'passwords' then what := 'PASSWORD_CHANGED'; when 'community_members' then what := 'COMMUNITY_JOIN'; about := r ->> 'name'; when 'leads' then what := 'LEAD'; about := r ->> 'interest'; when 'reviews' then what := 'REVIEW'; about := (r ->> 'stars') || ' stars'; more := jsonb_build_object('detail', left(r ->> 'body', 300)); when 'short_links' then what := 'LINK_CLICK'; about := '/' || (r ->> 'code'); more := jsonb_build_object('detail', left(r ->> 'url', 300)); when 'dm_jobs' then good := s = 'sent'; what := case when good then 'DM_SENT' else 'DM_FAILED' end; about := r ->> 'person'; more := jsonb_build_object('detail', left(case when good then r ->> 'body' else r ->> 'problem' end, 300)); when 'dm_followups' then good := s = 'sent'; what := case when good then 'DM_SENT' else 'DM_FAILED' end; about := r ->> 'person'; more := jsonb_build_object('detail', left('Follow-up ' || ((r ->> 'step')::int + 1) || ': ' || case when good then r ->> 'body' else r ->> 'problem' end, 300)); when 'yt_jobs' then good := s = 'sent'; what := case when good then 'YT_REPLY' else 'YT_FAILED' end; about := r ->> 'person'; more := jsonb_build_object('detail', left(case when good then r ->> 'reply' else r ->> 'problem' end, 300)); when 'social_targets' then good := s = 'posted'; what := case when good then 'POST_LIVE' else 'POST_FAILED' end; select coalesce(nullif(p.title, ''), left(p.caption, 80)) into about from social_posts p where p.id = (r ->> 'post_id')::uuid; more := jsonb_build_object('detail', left(case when good then r ->> 'link' else r ->> 'problem' end, 300)); end case; insert into events (email, type, target_title, meta, ok) values (coalesce(who, ''), what, coalesce(about, ''), more, good); return null; exception when others then raise warning 'keep_log: %', sqlerrm; return null; end $$;",
  keep("admin_log", "insert"), keep("community_members", "insert"), keep("leads", "insert"), keep("reviews", "insert", "new.source = ''"),
  keep("orders", "update", done("refunded")), keep("passwords", "update", "new.hash <> old.hash"), keep("short_links", "update", "new.clicks > old.clicks"),
  keep("dm_jobs", "update", done("sent", "failed")), keep("dm_followups", "update", done("sent", "failed")), keep("yt_jobs", "update", done("sent", "failed")), keep("social_targets", "update", done("posted", "failed")),
].join("\n");

/**
 * Supabase puts every table behind a public web address, so each one is locked unless a policy opens it.
 * Only published products are open. Everything else stays shut even to signed-in students, who get their own data from this site and never from Supabase.
 */
const TABLES = "short_links places products modules lessons resources bundle_items orders enrolments progress notes certificates login_codes rate_limits leads community_members admin_log images users events sheet_queue passwords admin_state visits study_days site_versions admins settings coupons traffic visitors reviews media mailboxes communities channels chat_messages telegram_chats social_accounts social_posts social_targets social_stats dm_rules dm_jobs dm_heard dm_clicks dm_followups yt_rules yt_jobs slugs pay_links offers order_checks".split(" ");
const POLICIES = [
  ...TABLES.map((t) => `alter table ${t} enable row level security;`),
  "drop policy if exists published on products;", // it once let anyone with the public Supabase key read whole rows, class links included
].join("\n");

/** Safe to run again: it only creates what is missing. */
export const SCHEMA = `
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  kind text not null check (kind in ('course','toolkit','bundle')),
  track text check (track in ('hacking','osint','ai')),
  title text not null,
  formerly text not null default '',
  summary text not null default '',
  level text not null check (level in ('Beginner','Intermediate','Offensive/Red Team')),
  thumbnail text not null default '',
  price_inr numeric(10,2) not null check (price_inr >= 1),
  price_usd numeric(10,2) not null check (price_usd >= 1),
  price_ppp numeric(10,2) check (price_ppp >= 1),
  outcomes jsonb not null default '[]',
  tools jsonb not null default '[]',
  needs jsonb not null default '[]',
  published boolean not null default false,
  position int not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists modules (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  title text not null,
  hands_on boolean not null default false,
  position int not null
);
create index if not exists modules_product on modules (product_id);
create table if not exists lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references modules on delete cascade,
  title text not null,
  video_id text,
  position int not null
);
alter table lessons add column if not exists summary text not null default '';
alter table lessons add column if not exists seconds int;
alter table lessons add column if not exists preview boolean not null default false;
create index if not exists lessons_module on lessons (module_id);
create table if not exists resources (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  lesson_id uuid references lessons on delete cascade,
  title text not null,
  drive_id text not null,
  position int not null
);
create index if not exists resources_product on resources (product_id);
create table if not exists bundle_items (
  bundle_id uuid not null references products on delete cascade,
  product_id uuid not null references products on delete cascade,
  primary key (bundle_id, product_id)
);
create table if not exists orders (
  id text primary key,
  product_id uuid not null references products,
  title text not null,
  email text not null,
  amount int not null,
  currency text not null,
  country text,
  status text not null default 'created' check (status in ('created','paid','refunded')),
  payment_id text unique,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists orders_email on orders (email);
create table if not exists enrolments (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  product_id uuid not null references products,
  source text not null check (source in ('order','admin')),
  order_id text references orders,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (email, product_id)
);
create table if not exists progress (
  email text not null,
  lesson_id uuid not null references lessons on delete cascade,
  primary key (email, lesson_id)
);
create table if not exists notes (
  email text not null,
  lesson_id uuid not null references lessons on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (email, lesson_id)
);
create table if not exists certificates (
  id text primary key,
  email text not null,
  name text not null,
  product_id uuid not null references products,
  title text not null,
  issued_at timestamptz not null default now(),
  unique (email, product_id)
);
create table if not exists login_codes (email text primary key, code_hash text not null, expires_at timestamptz not null, attempts int not null default 0);
create table if not exists rate_limits (key text primary key, hits int not null, resets_at timestamptz not null);
create table if not exists leads (email text not null, interest text not null, created_at timestamptz not null default now(), primary key (email, interest));
create table if not exists community_members (email text primary key, name text not null, phone text not null default '', profession text not null, category text not null default '', created_at timestamptz not null default now());
create table if not exists admin_log (id bigint generated always as identity primary key, action text not null, detail text not null, at timestamptz not null default now());
alter table products add column if not exists format text check (format in ('pdf','vault','app','prompts','code'));
alter table products add column if not exists sale_inr numeric(10,2) check (sale_inr >= 1);
alter table products add column if not exists sale_usd numeric(10,2) check (sale_usd >= 1);
alter table products add column if not exists waitlist boolean not null default false;
alter table products add column if not exists created_at timestamptz not null default now();
alter table products drop constraint if exists products_track_check;
alter table products add constraint products_track_check check (track in ('ai','agents','hacking','cyber','osint'));
alter table products drop constraint if exists products_price_inr_check;
alter table products add constraint products_price_inr_check check (price_inr >= 0);
alter table products drop constraint if exists products_price_usd_check;
alter table products add constraint products_price_usd_check check (price_usd >= 0);
alter table lessons add column if not exists kind text not null default 'video' check (kind in ('video','article','lab','resource'));
alter table lessons add column if not exists part text not null default '';
alter table lessons add column if not exists body text not null default '';
alter table lessons add column if not exists link text not null default '';
alter table lessons add column if not exists ready boolean not null default false;
update lessons set ready = true where video_id is not null and not ready;
alter table resources add column if not exists url text;
alter table resources alter column drive_id drop not null;
create table if not exists images (id uuid primary key default gen_random_uuid(), type text not null, data bytea not null, created_at timestamptz not null default now());
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null default '',
  avatar text not null default '',
  provider text not null default 'Email',
  country text,
  currency text,
  login_count int not null default 0,
  joined_at timestamptz not null default now(),
  last_login timestamptz,
  status text not null default 'active' check (status in ('active','blocked'))
);
create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  email text not null default '',
  type text not null,
  target_id text not null default '',
  target_title text not null default '',
  meta jsonb not null default '{}'
);
create index if not exists events_at on events (at desc);
create index if not exists events_type on events (type, at desc);
create table if not exists sheet_queue (tab text not null, key text not null, queued_at timestamptz not null default clock_timestamp(), primary key (tab, key));
create table if not exists passwords (email text primary key, hash text not null, updated_at timestamptz not null default now());
alter table progress add column if not exists at timestamptz not null default now();
alter table certificates add column if not exists path text;
alter table certificates add column if not exists old_path text;
create unique index if not exists certificates_path on certificates (path);
create table if not exists visits (email text not null, product_id uuid not null references products on delete cascade, lesson_id uuid not null references lessons on delete cascade, at timestamptz not null default now(), primary key (email, product_id));
create table if not exists study_days (email text not null, day date not null, primary key (email, day));
create table if not exists admin_state (key text primary key, value text not null default '', at timestamptz not null default now());
alter table products add column if not exists pass_percent int not null default 75 check (pass_percent between 1 and 100);
alter table products add column if not exists featured boolean not null default false;
with once as (insert into admin_state (key) values ('cyber_category') on conflict do nothing returning key) update products set track = 'cyber' where track = 'hacking' and slug in ('cybersecurity-ai-defense', 'bootcamp') and exists (select 1 from once);
alter table certificates add column if not exists percent int not null default 75;
alter table certificates alter column product_id drop not null;
alter table certificates add column if not exists manual boolean not null default false;
create index if not exists certificates_person on certificates (split_part(path, '/', 1));
create table if not exists slugs (old text primary key, product_id uuid not null references products on delete cascade);
insert into admin_state (key) select 'seeded' where exists (select 1 from products) on conflict do nothing;
create table if not exists site_versions (id uuid primary key default gen_random_uuid(), at timestamptz not null default clock_timestamp(), content jsonb not null);
alter table products drop constraint if exists products_format_check;
alter table products add constraint products_format_check check (format in ('pdf','vault','app','prompts','code','image','video','music','doc','link'));
alter table products add column if not exists hidden boolean not null default false;
alter table products add column if not exists page jsonb not null default '{}';
alter table products add column if not exists auto_price boolean not null default true;
alter table products add column if not exists fixed jsonb not null default '{}';
alter table products add column if not exists presell boolean not null default false;
with once as (insert into admin_state (key) values ('presell_all') on conflict do nothing returning key) update products set presell = true where price_inr > 0 and not waitlist and exists (select 1 from once);
alter table passwords add column if not exists verified boolean not null default true;
alter table passwords add column if not exists created_at timestamptz not null default now();
alter table users add column if not exists phone text;
alter table users add column if not exists profession text;
alter table users add column if not exists detail text;
alter table users add column if not exists sessions_from timestamptz;
create unique index if not exists users_phone on users (phone);
alter table orders add column if not exists account uuid;
alter table orders add column if not exists coupon text;
alter table orders add column if not exists source text not null default '';
alter table enrolments add column if not exists account uuid;
alter table admin_log add column if not exists who text not null default '';
create index if not exists admin_log_at on admin_log (at);
create table if not exists admins (email text primary key, name text not null default '', hash text not null, sections jsonb not null default '[]', active boolean not null default true, created_at timestamptz not null default now(), last_login timestamptz);
create table if not exists settings (key text primary key, value jsonb not null default '{}', secret text not null default '', at timestamptz not null default now());
create table if not exists coupons (code text primary key, percent int not null check (percent between 1 and 95), product_id uuid references products on delete cascade, max_uses int, expires_at timestamptz, active boolean not null default true, created_at timestamptz not null default now());
create table if not exists traffic (day date not null, path text not null, source text not null, country text not null default '', views int not null default 0, primary key (day, path, source, country));
create table if not exists visitors (day date not null, hash text not null, primary key (day, hash));
create table if not exists reviews (id uuid primary key default gen_random_uuid(), email text not null, name text not null, product_id uuid not null references products on delete cascade, stars int not null check (stars between 1 and 5), body text not null default '', status text not null default 'waiting' check (status in ('waiting','shown','hidden')), created_at timestamptz not null default now(), unique (email, product_id));
alter table reviews add column if not exists source text not null default '';
create table if not exists media (id uuid primary key default gen_random_uuid(), path text not null, name text not null, type text not null, size bigint not null, width int, height int, seconds int, purpose text not null default 'file' check (purpose in ('file','social')), ready boolean not null default false, gone boolean not null default false, created_at timestamptz not null default now());
create table if not exists mailboxes (id uuid primary key default gen_random_uuid(), address text not null unique, kind text not null check (kind in ('password','outlook')), settings jsonb not null default '{}', secret text not null, sends boolean not null default false, created_at timestamptz not null default now());
create table if not exists communities (id uuid primary key default gen_random_uuid(), slug text not null unique, title text not null, about text not null default '', cover text not null default '', access text not null default 'open' check (access in ('open','buyers')), product_id uuid references products on delete set null, links jsonb not null default '[]', published boolean not null default false, position int not null default 0, created_at timestamptz not null default now());
create table if not exists channels (id uuid primary key default gen_random_uuid(), community_id uuid not null references communities on delete cascade, name text not null, topic text not null default '', locked boolean not null default false, telegram_chat text, position int not null default 0);
create table if not exists chat_messages (id bigint generated always as identity primary key, channel_id uuid not null references channels on delete cascade, email text not null default '', name text not null, body text not null, team boolean not null default false, origin text not null default 'site', hidden boolean not null default false, at timestamptz not null default now());
create index if not exists chat_messages_channel on chat_messages (channel_id, id);
create table if not exists telegram_chats (id text primary key, title text not null, active boolean not null default true, at timestamptz not null default now());
create table if not exists social_accounts (id uuid primary key default gen_random_uuid(), platform text not null check (platform in ('instagram','facebook','youtube','linkedin')), external_id text not null, name text not null, handle text not null default '', avatar text not null default '', followers bigint, token text not null, refresh text not null default '', expires_at timestamptz, problem text not null default '', daily_limit int not null default 10, checked_at timestamptz, created_at timestamptz not null default now(), unique (platform, external_id));
create table if not exists social_posts (id uuid primary key default gen_random_uuid(), title text not null default '', caption text not null default '', media jsonb not null default '[]', link text not null default '', privacy text not null default 'public', status text not null default 'draft' check (status in ('draft','queued')), run_at timestamptz, created_at timestamptz not null default now());
alter table social_posts add column if not exists extras jsonb not null default '{}';
create table if not exists social_targets (id uuid primary key default gen_random_uuid(), post_id uuid not null references social_posts on delete cascade, account_id uuid not null references social_accounts on delete cascade, status text not null default 'waiting' check (status in ('waiting','working','posted','failed')), step jsonb not null default '{}', external_id text, link text, problem text not null default '', tries int not null default 0, next_at timestamptz not null default now(), posted_at timestamptz, unique (post_id, account_id));
create index if not exists social_targets_due on social_targets (next_at) where status in ('waiting','working');
create table if not exists social_stats (account_id uuid not null references social_accounts on delete cascade, day date not null, followers bigint not null, primary key (account_id, day));
create table if not exists dm_rules (id uuid primary key default gen_random_uuid(), name text not null, accounts jsonb not null default '[]', posts jsonb not null default '[]', words jsonb not null default '[]', replies jsonb not null default '[]', message text not null, buttons jsonb not null default '[]', active boolean not null default false, since timestamptz not null default now(), created_at timestamptz not null default now());
create table if not exists dm_jobs (comment_id text primary key, rule_id uuid references dm_rules on delete set null, account_id uuid not null references social_accounts on delete cascade, media_id text not null default '', person text not null default '', body text not null default '', reply text not null default '', status text not null default 'waiting' check (status in ('waiting','sent','failed')), replied boolean not null default false, problem text not null default '', tries int not null default 0, next_at timestamptz not null default now(), created_at timestamptz not null default now(), sent_at timestamptz);
create index if not exists dm_jobs_due on dm_jobs (next_at) where status = 'waiting';
alter table dm_rules add column if not exists trigger text not null default 'comment' check (trigger in ('comment','dm','story','live','share'));
alter table dm_rules add column if not exists scope text not null default 'all' check (scope in ('all','chosen','next'));
update dm_rules set scope = 'chosen' where scope = 'all' and posts <> '[]'::jsonb;
alter table dm_rules add column if not exists found jsonb not null default '{}';
alter table dm_rules add column if not exists cover text not null default '';
alter table dm_rules add column if not exists ask_follow boolean not null default false;
alter table dm_rules add column if not exists ask_email boolean not null default false;
alter table dm_rules add column if not exists texts jsonb not null default '{}';
alter table dm_jobs add column if not exists code text not null default left(replace(gen_random_uuid()::text, '-', ''), 12);
alter table dm_jobs add column if not exists kind text not null default 'comment';
alter table dm_jobs add column if not exists person_id text not null default '';
alter table dm_jobs add column if not exists stage text not null default 'start' check (stage in ('start','check','email','again'));
alter table dm_jobs add column if not exists asks int not null default 0;
alter table dm_jobs add column if not exists messages int not null default 0;
alter table dm_jobs add column if not exists followed boolean;
alter table dm_jobs add column if not exists followed_at timestamptz;
alter table dm_jobs add column if not exists email text not null default '';
alter table dm_jobs add column if not exists email_at timestamptz;
alter table dm_jobs drop constraint if exists dm_jobs_status_check;
alter table dm_jobs add constraint dm_jobs_status_check check (status in ('waiting','asked','sent','failed'));
update dm_jobs set messages = 1 where messages = 0 and status = 'sent';
create unique index if not exists dm_jobs_code on dm_jobs (code);
create index if not exists dm_jobs_person on dm_jobs (account_id, person_id) where status = 'asked';
create table if not exists dm_heard (id text primary key, account_id uuid not null references social_accounts on delete cascade, person text not null, mark text not null, at timestamptz not null);
create index if not exists dm_heard_person on dm_heard (account_id, person, at);
create table if not exists dm_clicks (comment_id text not null references dm_jobs on delete cascade, button int not null, at timestamptz not null default now());
create index if not exists dm_clicks_job on dm_clicks (comment_id);
alter table dm_rules add column if not exists followups jsonb not null default '[]';
alter table dm_jobs add column if not exists heard_at timestamptz;
create table if not exists dm_followups (comment_id text not null references dm_jobs on delete cascade, step int not null, person text not null default '', body text not null default '', status text not null default 'waiting' check (status in ('waiting','sent','skipped','failed')), problem text not null default '', tries int not null default 0, due_at timestamptz not null, sent_at timestamptz, primary key (comment_id, step));
create index if not exists dm_followups_due on dm_followups (due_at) where status = 'waiting';
create table if not exists yt_rules (id uuid primary key default gen_random_uuid(), name text not null, accounts jsonb not null default '[]', videos jsonb not null default '[]', words jsonb not null default '[]', replies jsonb not null default '[]', active boolean not null default false, runs int not null default 0, since timestamptz not null default now(), created_at timestamptz not null default now());
create table if not exists yt_jobs (comment_id text primary key, rule_id uuid references yt_rules on delete set null, account_id uuid not null references social_accounts on delete cascade, video_id text not null, person text not null default '', person_id text not null default '', body text not null default '', reply text not null default '', status text not null default 'waiting' check (status in ('waiting','sent','failed')), problem text not null default '', tries int not null default 0, next_at timestamptz not null default now(), created_at timestamptz not null default now(), sent_at timestamptz);
create index if not exists yt_jobs_due on yt_jobs (next_at) where status = 'waiting';
alter table products add column if not exists extra jsonb not null default '{}';
alter table products add column if not exists zone_prices jsonb not null default '{}';
alter table enrolments add column if not exists expires_at timestamptz;
create table if not exists pay_links (id uuid primary key default gen_random_uuid(), slug text not null unique, title text not null, about text not null default '', amount numeric(12,2) check (amount >= 1), currency text not null default 'INR', payer jsonb not null default '{}', ask_phone boolean not null default false, max_uses int, expires_at timestamptz, thanks jsonb not null default '{}', active boolean not null default true, created_at timestamptz not null default now());
alter table orders alter column product_id drop not null;
alter table orders add column if not exists link_id uuid references pay_links on delete set null;
alter table orders add column if not exists bump_id uuid references products on delete set null;
alter table orders add column if not exists name text not null default '';
alter table orders add column if not exists phone text not null default '';
alter table orders add column if not exists answers jsonb not null default '[]';
create table if not exists offers (id uuid primary key default gen_random_uuid(), email text not null, product_id uuid not null references products on delete cascade, percent int check (percent between 1 and 99), amount numeric(12,2) check (amount >= 1), currency text not null default 'INR', created_at timestamptz not null default now(), unique (email, product_id));
create table if not exists short_links (code text primary key, url text not null, title text not null default '', clicks int not null default 0, last_click timestamptz, created_at timestamptz not null default now());
create table if not exists places (day date not null, country text not null default '', region text not null default '', city text not null, views int not null default 0, primary key (day, country, region, city));
alter table events add column if not exists ok boolean not null default true;
create table if not exists order_checks (order_id text primary key references orders on delete cascade, looks int not null default 0, next_at timestamptz not null default now());
${QUEUE}
${LOG}
${POLICIES}
`;
