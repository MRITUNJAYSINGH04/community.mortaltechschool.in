/* Who is signed in: cookies, passwords and signatures. */
import "server-only";
import { createHash, createHmac, pbkdf2, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { jwtVerify, SignJWT } from "jose";
import { appSecret } from "./app-secret.ts";

export const ADMIN_COOKIE = "__Host-mts_admin";
export const STUDENT_COOKIE = "__Host-mts_student";
export const OAUTH_COOKIE = "__Host-mts_oauth";
const ADMIN_HOURS = 8;
const STUDENT_DAYS = 30;

/**
 * Someone who has proved an email is theirs (Google, GitHub or an emailed code) sees everything under it, and `orderId` is null.
 * Anyone else is limited by it: to one order, if they have just paid, or to what this account itself got, if they made one by typing an email and a password.
 * Without that limit, anyone could type a buyer's email and open what that buyer paid for.
 */
export type Viewer = { email: string; orderId: string | null };
const ACCOUNT = "acct_";
export const accountScope = (userId: string) => ACCOUNT + userId;
/** The account's ID, for someone signed in to an account whose email isn't confirmed. */
export const accountOf = (viewer: Viewer | null) => (viewer?.orderId?.startsWith(ACCOUNT) ? viewer.orderId.slice(ACCOUNT.length) : null);
/** Signed in to an account of their own, confirmed or not. False for someone who only came from a payment. */
export const hasAccount = (viewer: Viewer | null): viewer is Viewer => Boolean(viewer && (!viewer.orderId || accountOf(viewer)));

function secret(): Uint8Array {
  const value = appSecret();
  if (!value) throw new Error("JWT_SECRET must be at least 32 characters");
  return new TextEncoder().encode(value);
}

export const hmac = (message: string, key: string) => createHmac("sha256", key).update(message).digest("hex");
export const keyedHash = (message: string) => hmac(message, new TextDecoder().decode(secret()));

export function same(a: string, b: string): boolean {
  const [x, y] = [a, b].map((text) => createHash("sha256").update(text).digest());
  return timingSafeEqual(x!, y!);
}

/** Checks a Razorpay signature. An unset secret never passes. */
export const isSigned = (message: string, signature: unknown, key: string | undefined) =>
  Boolean(key) && typeof signature === "string" && same(hmac(message, key!), signature);

const ROUNDS = 600_000;
/** Looks like pbkdf2:600000:<salt>:<hash>, the same as ADMIN_PASSWORD_HASH. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `pbkdf2:${ROUNDS}:${salt.toString("base64url")}:${(await promisify(pbkdf2)(password, salt, ROUNDS, 32, "sha256")).toString("base64url")}`;
}

/** Checks the owner's password, or a team member's when their saved hash is given. The /admin/login page can make the owner's. */
export async function isAdminPassword(password: string, saved = process.env.ADMIN_PASSWORD_HASH ?? ""): Promise<boolean> {
  const [scheme, rounds, salt, hash] = saved.split(":");
  if (scheme !== "pbkdf2" || !salt || !hash || !(Number(rounds) >= 100_000)) return false;
  const made = await promisify(pbkdf2)(password, Buffer.from(salt, "base64url"), Number(rounds), 32, "sha256");
  return same(made.toString("base64url"), hash);
}

/** The one owner of the site. Set in the environment, and checked again on every page and request. */
export const isAdminEmail = (email: string) => Boolean(process.env.ADMIN_EMAIL) && email.trim().toLowerCase() === process.env.ADMIN_EMAIL!.trim().toLowerCase();

/** Changes when the admin password changes, which signs out every existing admin session. */
export const stampOf = (hash: string) => createHash("sha256").update(hash).digest("base64url").slice(0, 16);
const adminStamp = () => stampOf(`${process.env.ADMIN_PASSWORD_HASH}`);

/** Whether the admin password is set. It is the only way into the admin panel: signing in on the site itself never opens it, whoever it is. */
export const adminReady = () => Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD_HASH && appSecret());

/** `team` is the stamp of a team member's password. Without it, this is the owner. */
export const makeAdminToken = (email: string, team?: string) =>
  new SignJWT(team ? { email, team } : { email, stamp: adminStamp() }).setProtectedHeader({ alg: "HS256" }).setAudience("admin").setExpirationTime(`${ADMIN_HOURS}h`).sign(secret());

/** Who an admin cookie belongs to. A team member still has to be looked up, because the owner can remove them at any time: lib/admin.ts does that. */
export async function readAdminToken(token: string | undefined): Promise<{ email: string; team: string | null } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { audience: "admin", algorithms: ["HS256"] });
    const email = String(payload.email);
    if (typeof payload.team === "string") return { email, team: payload.team };
    return payload.stamp === adminStamp() && isAdminEmail(email) ? { email, team: null } : null;
  } catch {
    return null;
  }
}
export const isAdminToken = async (token: string | undefined) => Boolean(await readAdminToken(token));

export const makeStudentToken = (viewer: Viewer) =>
  new SignJWT({ ...viewer }).setProtectedHeader({ alg: "HS256" }).setAudience("student").setIssuedAt().setExpirationTime(`${STUDENT_DAYS}d`).sign(secret());

/** `since` is when they signed in, in seconds. */
export async function readStudentToken(token: string | undefined): Promise<(Viewer & { since: number }) | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { audience: "student", algorithms: ["HS256"] });
    return { email: String(payload.email), orderId: typeof payload.orderId === "string" ? payload.orderId : null, since: payload.iat ?? 0 };
  } catch {
    return null;
  }
}

const cookie = (sameSite: "strict" | "lax", maxAge: number) => ({ httpOnly: true, secure: true, sameSite, path: "/", maxAge }) as const;
export const adminCookie = cookie("strict", ADMIN_HOURS * 3600);
/** Says this browser has been signed in to the panel before. It opens nothing by itself. */
export const KNOWN_COOKIE = "__Host-mts_known";
/** Lax, so that a student following the link in our email arrives signed in. */
export const studentCookie = cookie("lax", STUDENT_DAYS * 86_400);
/** Lives only while someone is away signing in with Google or GitHub. */
export const oauthCookie = cookie("lax", 600);
