import "server-only";
import type { Pool } from "pg";
import { SCHEMA } from "./schema.ts";
import { seed } from "./seed.ts";

export type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;
type Database = { query: Query; tx: <T>(work: (query: Query) => Promise<T>) => Promise<T> };

const shared = globalThis as { mtsDatabase?: Promise<Database> };

async function connect(): Promise<Database> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { Pool } = await import("pg");
    const pool: Pool = new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8000 });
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
    if (!(await query("select 1 from products limit 1")).length) await seed(query);
  });
}

async function withTables<T>(run: (db: Database) => Promise<T>): Promise<T> {
  const db = await database();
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
  const [row] = await query<{ hits: number }>(
    `insert into rate_limits as r (key, hits, resets_at) values ($1, 1, now() + make_interval(mins => $2::int))
     on conflict (key) do update set
       hits = case when r.resets_at < now() then 1 else r.hits + 1 end,
       resets_at = case when r.resets_at < now() then excluded.resets_at else r.resets_at end
     returning hits`,
    [key, minutes],
  );
  return row!.hits <= limit;
}
