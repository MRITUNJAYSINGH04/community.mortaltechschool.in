import "server-only";
import { randomBytes, scrypt, type ScryptOptions } from "node:crypto";
import { cookies } from "next/headers";
import { query } from "./db.ts";
import { record } from "./events.ts";
import { Problem } from "./http.ts";
import { getRegion } from "./region.ts";
import { ADMIN_COOKIE, adminCookie, isAdminEmail, makeAdminToken, makeStudentToken, same, STUDENT_COOKIE, studentCookie } from "./session.ts";

export type Provider = "Google" | "GitHub" | "Email";
export type Profile = { email: string; provider: Provider; name?: string; avatar?: string };
export type User = { id: string; email: string; name: string; avatar: string; login_count: number; status: string };

/**
 * Starts a session for someone who has just proved this email is theirs. Every way of signing in ends here.
 * Emails in ADMIN_EMAILS also get the separate admin session.
 */
export async function signIn({ email, provider, name = "", avatar = "" }: Profile): Promise<{ user: User; admin: boolean }> {
  const region = await getRegion();
  const [user] = await query<User>(
    `insert into users as u (email, name, avatar, provider, country, currency, login_count, last_login) values ($1, $2, $3, $4, $5, $6, 1, now())
     on conflict (email) do update set name = coalesce(nullif(excluded.name, ''), u.name), avatar = coalesce(nullif(excluded.avatar, ''), u.avatar), provider = excluded.provider,
       country = coalesce(excluded.country, u.country), currency = excluded.currency, login_count = u.login_count + (u.status = 'active')::int, last_login = case when u.status = 'active' then now() else u.last_login end
     returning id, email, name, avatar, login_count, status`,
    [email, name.slice(0, 80), /^https:\/\//.test(avatar) ? avatar.slice(0, 500) : "", provider, region.country, region.currency]);
  if (user!.status !== "active") throw new Problem(403, "This account is closed. Write to us if you think that's a mistake.");
  const admin = isAdminEmail(email);
  const jar = await cookies();
  jar.set(STUDENT_COOKIE, await makeStudentToken({ email, orderId: null }), studentCookie);
  jar.set(ADMIN_COOKIE, admin ? await makeAdminToken(email) : "", admin ? adminCookie : { ...adminCookie, maxAge: 0 }); // never leave an earlier admin signed in
  const detail = { email, id: user!.id, title: user!.name, meta: { provider, country: region.country } };
  if (user!.login_count === 1) await record("SIGNUP", detail);
  await record("LOGIN", detail);
  return { user: user!, admin };
}

export const getUser = async (email: string) => (await query<User>("select id, email, name, avatar, login_count, status from users where email = $1", [email]))[0];

/* ---------- Passwords ---------- */

const COST: ScryptOptions = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const derive = (password: string, salt: Buffer) =>
  new Promise<string>((done, fail) => scrypt(password.normalize("NFKC"), salt, 32, COST, (error, key) => (error ? fail(error) : done(key.toString("base64url")))));

/** Only call this for someone who has just entered an emailed code, so nobody can set a password on another person's email. */
export async function setPassword(email: string, password: string) {
  const salt = randomBytes(16);
  await query("insert into passwords (email, hash) values ($1, $2) on conflict (email) do update set hash = excluded.hash, updated_at = now()", [email, `${salt.toString("base64url")}:${await derive(password, salt)}`]);
}

export async function isPassword(email: string, password: string): Promise<boolean> {
  const [row] = await query<{ hash: string }>("select hash from passwords where email = $1", [email]);
  const [salt, hash] = (row?.hash ?? "").split(":");
  // Do the same work when there is no account, so the time taken doesn't show whether there is one.
  const made = await derive(password, salt ? Buffer.from(salt, "base64url") : randomBytes(16));
  return Boolean(hash) && same(made, hash!);
}
