/* The one way to the database. `query` runs one statement, `tx` runs several that all succeed or all fail. Missing tables are made by themselves from lib/schema.ts. */
import "server-only";
import type { Pool } from "pg";
import { databaseUrl } from "./database-url.ts";
import { SCHEMA } from "./schema.ts";
import { seed } from "./seed.ts";

export type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;
type Database = { query: Query; tx: <T>(work: (query: Query) => Promise<T>) => Promise<T> };

const shared = globalThis as { mtsDatabase?: Promise<Database>; mtsDownUntil?: number };

/** The database can't be reached, or is paused. Anything else, such as a broken query, is a fault of ours. */
export class DatabaseDown extends Error {}

const isOutage = (error: unknown) => {
  const { code, message = "" } = error as { code?: string; message?: string };
  if (code && /^[0-9A-Z]{5}$/.test(code) && !/^E[A-Z]+$/.test(code)) return /^(08|53|57P|XX)/.test(code);
  return /^E(CONN|NOTFOUND|TIMEDOUT|HOST|AI_AGAIN|PIPE)/.test(code ?? "") || /timeout|terminated|DATABASE_URL is not set|Tenant or user not found/i.test(message);
};

/**
 * Always encrypts, except to a database on this computer. Supabase signs its own certificate, so checking who answered needs that certificate in DATABASE_CA.
 * An sslmode in the connection string wins over this.
 */
const encryption = (url: string) => {
  const { hostname } = new URL(url);
  if (hostname === "localhost" || hostname === "127.0.0.1") return false;
  const ca = process.env.DATABASE_CA?.replace(/\\n/g, "\n");
  return ca ? { ca } : { rejectUnauthorized: false };
};

async function connect(): Promise<Database> {
  const url = databaseUrl();
  if (url) {
    const { Pool } = await import("pg");
    const pool: Pool = new Pool({ connectionString: url, ssl: encryption(url), max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8000 });
    pool.on("error", (error) => console.error("Idle database connection dropped:", error.message));
    return {
      query: async (text, params) => (await pool.query(text, params)).rows,
      tx: async (work) => {
        const client = await pool.connect();
        try {
          await client.query("begin");
          const result = await work(async (text, params) => (await client.query(text, params)).rows);
          await client.query("commit");
          return result;
        } catch (error) {
          await client.query("rollback").catch(() => {});
          throw error;
        } finally {
          client.release();
        }
      },
    };
  }
  if (process.env.VERCEL) throw new Error("DATABASE_URL is not set");
  // On your own computer, use a real Postgres that runs inside Node and saves to .data/.
  const { PGlite } = await import("@electric-sql/pglite");
  const local = await PGlite.create(process.env.LOCAL_DATA ?? ".data");
  return {
    query: async (text, params) => (await local.query(text, params)).rows as never,
    tx: (work) => local.transaction((t) => work(async (text, params) => (await t.query(text, params)).rows as never)) as never,
  };
}

const database = () =>
  (shared.mtsDatabase ??= connect().catch((error) => {
    shared.mtsDatabase = undefined; // try again on the next request
    throw error;
  }));

/** Creates the tables, and adds the starting catalogue if there are no products. The lock stops two servers doing it at once. */
async function setUp(db: Database) {
  await db.tx(async (query) => {
    await query("select pg_advisory_xact_lock(724001)");
    for (const statement of SCHEMA.split(";\n").filter((s) => s.trim())) await query(statement);
    if (!(await query("select 1 from products union all select 1 from admin_state where key = 'seeded' limit 1")).length) { await seed(query); await query("update products set presell = true where price_inr > 0 and not waitlist"); }
  });
}

async function withTables<T>(run: (db: Database) => Promise<T>): Promise<T> {
  // After a failure, answer at once for a while instead of making every visitor wait for the same timeout.
  if (Date.now() < (shared.mtsDownUntil ?? 0)) throw new DatabaseDown("The database was unreachable a moment ago");
  try {
    const db = await database();
    return await orSetUp(db, run);
  } catch (error) {
    if (!isOutage(error)) throw error;
    shared.mtsDownUntil = Date.now() + 20_000;
    throw new DatabaseDown((error as Error).message);
  }
}

async function orSetUp<T>(db: Database, run: (db: Database) => Promise<T>): Promise<T> {
  try {
    return await run(db);
  } catch (error) {
    // 42P01 and 42703: a table or column does not exist yet, so this is a new database or one from before an update.
    if (!["42P01", "42703"].includes((error as { code?: string }).code ?? "")) throw error;
    await setUp(db);
    return run(db);
  }
}

export const query: Query = (text, params) => withTables((db) => db.query(text, params));
export const tx = <T>(work: (query: Query) => Promise<T>) => withTables((db) => db.tx(work));

/** Counts one attempt and says whether it is still within the limit. Kept in the database because every request may hit a different server. */
export async function allow(key: string, limit: number, minutes: number): Promise<boolean> {
  const [row] = await countHit(key, minutes).catch((error) => {
    if (!(error instanceof DatabaseDown)) throw error;
    // Without the database, each server counts for itself.
    const now = Date.now(), seen = here.get(key);
    if (here.size > 5000) here.clear();
    const next = seen && seen.until > now ? { hits: seen.hits + 1, until: seen.until } : { hits: 1, until: now + minutes * 60_000 };
    here.set(key, next);
    return [next];
  });
  return row!.hits <= limit;
}

const here = new Map<string, { hits: number; until: number }>();
const countHit = (key: string, minutes: number) =>
  query<{ hits: number }>(
    `insert into rate_limits as r (key, hits, resets_at) values ($1, 1, now() + make_interval(mins => $2::int))
     on conflict (key) do update set
       hits = case when r.resets_at < now() then 1 else r.hits + 1 end,
       resets_at = case when r.resets_at < now() then excluded.resets_at else r.resets_at end
     returning hits`,
    [key, minutes],
  );
