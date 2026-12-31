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
create table if not exists admin_log (id bigint generated always as identity primary key, action text not null, detail text not null, at timestamptz not null default now());
`;
