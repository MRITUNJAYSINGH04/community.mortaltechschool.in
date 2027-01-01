/* Small settings kept in the database. */
import "server-only";
import { query } from "./db.ts";
import { seal, unseal } from "./seal.ts";

/** Things the admin sets that don't belong to one table. `secret` is kept sealed, and is never sent to a browser. */
export const readSetting = async <T>(key: string) => (await query<{ value: T }>("select value from settings where key = $1", [key]))[0]?.value ?? null;
export const readSecret = async (key: string) => unseal((await query<{ secret: string }>("select secret from settings where key = $1", [key]))[0]?.secret);

/** Leaves the saved secret alone when none is given. */
export const saveSetting = (key: string, value: unknown, secret?: string) =>
  query("insert into settings (key, value, secret) values ($1, $2::jsonb, $3) on conflict (key) do update set value = excluded.value, secret = case when $4::boolean then excluded.secret else settings.secret end, at = now()",
    [key, JSON.stringify(value), secret ? seal(secret) : "", secret !== undefined]);
export const dropSetting = (key: string) => query("delete from settings where key = $1", [key]);
