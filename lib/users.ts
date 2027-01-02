/* Accounts: making them, signing in, passwords, and confirming an email. */
import "server-only";
import { randomBytes, scrypt, type ScryptOptions } from "node:crypto";
import { cookies } from "next/headers";
import { DatabaseDown, query } from "./db.ts";
import { record } from "./events.ts";
import { Problem } from "./http.ts";
import { getRegion } from "./region.ts";
import { onTeam } from "./admin.ts";
import { accountOf, accountScope, ADMIN_COOKIE, adminCookie, isAdminEmail, makeStudentToken, readStudentToken, same, STUDENT_COOKIE, studentCookie, type Viewer } from "./session.ts";

export type Provider = "Google" | "GitHub" | "Email" | "Password" | "Phone";
/** `verified` is false for an account made by typing an email and a password, which proves nothing about who owns the email. */
export type Profile = { email: string; provider: Provider; name?: string; avatar?: string; verified?: boolean };
/** `profession` and `detail` are what they told us they do. Null until they have. */
export type User = { id: string; email: string; name: string; avatar: string; login_count: number; status: string; phone: string | null; profession: string | null; detail: string | null };
const FIELDS = "id, email, name, avatar, login_count, status, phone, profession, detail";

/**
 * Starts a session. Every way of signing in ends here.
 * It only ever opens a student's account. The admin panel has its own sign-in page, and its own password.
 */
export async function signIn({ email, provider, name = "", avatar = "", verified = true }: Profile): Promise<User> {
  const region = await getRegion();
  const [user] = await query<User>(
    `insert into users as u (email, name, avatar, provider, country, currency, login_count, last_login) values ($1, $2, $3, $4, $5, $6, 1, now())
     on conflict (email) do update set name = case when $7::boolean then coalesce(nullif(excluded.name, ''), u.name) else coalesce(nullif(u.name, ''), excluded.name) end, avatar = coalesce(nullif(excluded.avatar, ''), u.avatar), provider = excluded.provider,
       country = coalesce(excluded.country, u.country), currency = excluded.currency, login_count = u.login_count + (u.status = 'active')::int, last_login = case when u.status = 'active' then now() else u.last_login end
     returning ${FIELDS}`,
    [email, name.slice(0, 80), /^https:\/\//.test(avatar) ? avatar.slice(0, 500) : "", provider, region.country, region.currency, verified]);
  if (user!.status !== "active") throw new Problem(403, "This account is closed. Write to us if you think that's a mistake.");
  // The owner of this email has shown up. Someone else may have made an account on it before by typing it, so that password and what it could open end here.
  if (verified && (provider === "Google" || provider === "GitHub" || provider === "Email") && (await query("delete from passwords where email = $1 and not verified returning email", [email])).length)
    await query("with e as (update enrolments set account = null where email = $1) update orders set account = null where email = $1", [email]);
  const jar = await cookies();
  // They may have paid in this browser a moment ago, before making the account. That order is theirs.
  const before = await readStudentToken(jar.get(STUDENT_COOKIE)?.value);
  if (!verified && before?.email === email && before.orderId && !accountOf(before)) await keepOrder(before.orderId, email, user!.id);
  jar.set(STUDENT_COOKIE, await makeStudentToken({ email, orderId: verified ? null : accountScope(user!.id) }), studentCookie);
  jar.set(ADMIN_COOKIE, "", { ...adminCookie, maxAge: 0 }); // never leave an earlier admin signed in behind a student
  const detail = { email, id: user!.id, title: user!.name, meta: { provider, country: region.country } };
  if (user!.login_count === 1) await record("SIGNUP", detail);
  await record("LOGIN", detail);
  return user!;
}

export const getUser = async (email: string) => (await query<User>(`select ${FIELDS} from users where email = $1`, [email]))[0];

/** Saves whether they study or work, and where. */
export const setAbout = (email: string, profession: string, detail: string) => query("update users set profession = $2, detail = $3 where email = $1", [email, profession, detail]);

/** Puts a paid order, and what it opened, into an account. Only for someone who has shown the order is theirs. */
async function keepOrder(orderId: string, email: string, userId: string): Promise<boolean> {
  const rows = await query(
    `with o as (update orders set account = $3 where (id = $1 or payment_id = $1) and email = $2 and status = 'paid' and (account is null or account = $3) returning id)
     update enrolments e set account = $3 from o where e.email = $2 and e.revoked_at is null and e.order_id = o.id returning e.id`, [orderId, email, userId]);
  return rows.length > 0;
}

/** Adds an earlier purchase to an account with the payment ID from the receipt, which only the buyer has. */
export const addPurchase = async (viewer: Viewer, paymentId: string) => { const id = accountOf(viewer); return id ? keepOrder(paymentId, viewer.email, id) : false; };

/* ---------- Passwords ---------- */

const COST: ScryptOptions = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const derive = (password: string, salt: Buffer) =>
  new Promise<string>((done, fail) => scrypt(password.normalize("NFKC"), salt, 32, COST, (error, key) => (error ? fail(error) : done(key.toString("base64url")))));

const seal = async (password: string) => { const salt = randomBytes(16); return `${salt.toString("base64url")}:${await derive(password, salt)}`; };

/** Only call this for someone who has proved the email is theirs, or when the admin vouches for them. It replaces any password the account had. */
export const setPassword = async (email: string, password: string) => {
  await query("insert into passwords (email, hash) values ($1, $2) on conflict (email) do update set hash = excluded.hash, updated_at = now(), verified = true", [email, await seal(password)]);
  // Whoever was signed in with the old password is signed out. The few seconds leave room for the clocks of two servers.
  await query("update users set sessions_from = now() - interval '5 seconds' where email = $1", [email]);
};
/** False once the password was changed after this session began. Without the database nobody is signed out. */
export const stillSignedIn = async (email: string, since: number) =>
  (await query("select 1 from users where email = $1 and sessions_from > to_timestamp($2)", [email, since]).catch((error) => { if (error instanceof DatabaseDown) return []; throw error; })).length === 0;

/**
 * Makes an account from an email or phone number and a password, with nothing sent to check it.
 * It never takes over an account that is already in use, and an admin's email can't be used this way.
 */
export async function createAccount(email: string, password: string, phone: string | null): Promise<"made" | "taken" | "google"> {
  if (isAdminEmail(email) || (await onTeam(email))) return "google";
  const [known] = await query<{ login_count: number; password: boolean }>("select u.login_count, exists (select 1 from passwords p where p.email = u.email) as password from users u where u.email = $1", [email]);
  if (known?.password) return "taken";
  if (known && known.login_count > 0) return "google";
  const rows = await query("insert into passwords (email, hash, verified) values ($1, $2, $3) on conflict do nothing returning email", [email, await seal(password), phone !== null]);
  if (!rows.length) return "taken";
  if (phone) await query("insert into users (email, phone) values ($1, $2) on conflict (email) do update set phone = excluded.phone", [email, phone]);
  return "made";
}

/** The admin knows this person, so their account may open everything under its email from now on. */
export const confirmAccount = async (userId: string) => (await query<{ email: string }>("update passwords p set verified = true from users u where u.id = $1 and p.email = u.email returning p.email", [userId]))[0]?.email ?? null;

/** Null when the email or password is wrong. */
export async function checkPassword(email: string, password: string): Promise<{ verified: boolean } | null> {
  const [row] = await query<{ hash: string; verified: boolean }>("select hash, verified from passwords where email = $1", [email]);
  const [salt, hash] = (row?.hash ?? "").split(":");
  // Do the same work when there is no account, so the time taken doesn't show whether there is one.
  const made = await derive(password, salt ? Buffer.from(salt, "base64url") : randomBytes(16));
  return hash && same(made, hash) ? { verified: row!.verified } : null;
}
