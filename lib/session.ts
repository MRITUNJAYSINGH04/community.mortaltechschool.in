import "server-only";
import { createHash, createHmac, pbkdf2, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { jwtVerify, SignJWT } from "jose";

export const ADMIN_COOKIE = "__Host-mts_admin";
export const STUDENT_COOKIE = "__Host-mts_student";
export const OAUTH_COOKIE = "__Host-mts_oauth";
const ADMIN_HOURS = 8;
const STUDENT_DAYS = 30;

/**
 * Someone signed in with an emailed code sees everything bought with that email.
 * Someone who has just paid has not proved the email is theirs, so `orderId` limits them to that order.
 */
export type Viewer = { email: string; orderId: string | null };

function secret(): Uint8Array {
  const value = process.env.JWT_SECRET ?? "";
  if (value.length < 32) throw new Error("JWT_SECRET must be at least 32 characters");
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

/** ADMIN_PASSWORD_HASH looks like pbkdf2:600000:<salt>:<hash>. The /admin/login page can make one for you. */
export async function isAdminPassword(password: string): Promise<boolean> {
  const [scheme, rounds, salt, hash] = (process.env.ADMIN_PASSWORD_HASH ?? "").split(":");
  if (scheme !== "pbkdf2" || !salt || !hash || !(Number(rounds) >= 100_000)) return false;
  const made = await promisify(pbkdf2)(password, Buffer.from(salt, "base64url"), Number(rounds), 32, "sha256");
  return same(made.toString("base64url"), hash);
}

/** The only people who can open the admin panel. Set in the environment, and checked again on every page and request. */
const adminEmails = () => `${process.env.ADMIN_EMAIL ?? ""},${process.env.ADMIN_EMAILS ?? ""}`.toLowerCase().split(",").map((e) => e.trim()).filter(Boolean);
export const isAdminEmail = (email: string) => adminEmails().includes(email.trim().toLowerCase());

/** Changes when the admin password changes, which signs out every existing admin session. */
const adminStamp = () => createHash("sha256").update(`${process.env.ADMIN_PASSWORD_HASH}`).digest("base64url").slice(0, 16);

/** Whether the separate admin password works. Admins can also sign in like anyone else, with an email in ADMIN_EMAILS. */
export const adminReady = () => Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD_HASH && (process.env.JWT_SECRET ?? "").length >= 32);

export const makeAdminToken = (email: string) =>
  new SignJWT({ email, stamp: adminStamp() }).setProtectedHeader({ alg: "HS256" }).setAudience("admin").setExpirationTime(`${ADMIN_HOURS}h`).sign(secret());

export async function isAdminToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, secret(), { audience: "admin", algorithms: ["HS256"] });
    return payload.stamp === adminStamp() && isAdminEmail(String(payload.email));
  } catch {
    return false;
  }
}

export const makeStudentToken = (viewer: Viewer) =>
  new SignJWT({ ...viewer }).setProtectedHeader({ alg: "HS256" }).setAudience("student").setExpirationTime(`${STUDENT_DAYS}d`).sign(secret());

export async function readStudentToken(token: string | undefined): Promise<Viewer | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { audience: "student", algorithms: ["HS256"] });
    return { email: String(payload.email), orderId: typeof payload.orderId === "string" ? payload.orderId : null };
  } catch {
    return null;
  }
}

const cookie = (sameSite: "strict" | "lax", maxAge: number) => ({ httpOnly: true, secure: true, sameSite, path: "/", maxAge }) as const;
export const adminCookie = cookie("strict", ADMIN_HOURS * 3600);
/** Lax, so that a student following the link in our email arrives signed in. */
export const studentCookie = cookie("lax", STUDENT_DAYS * 86_400);
/** Lives only while someone is away signing in with Google or GitHub. */
export const oauthCookie = cookie("lax", 600);
