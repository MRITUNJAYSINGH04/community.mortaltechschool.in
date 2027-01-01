import "server-only";
import { randomBytes } from "node:crypto";
import { keyedHash, same } from "./session.ts";
import { SITE } from "./site-url.ts";

/**
 * Connecting an account means leaving for another site and coming back. The admin's own cookie isn't sent on the way back,
 * so this short-lived one shows that an admin started it in this browser.
 */
export const CONNECT_COOKIE = "__Host-mts_connect";
export const connectCookie = { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 } as const;
export function startConnect(app: string) {
  const state = randomBytes(18).toString("base64url"), until = Math.floor(Date.now() / 1000) + 600;
  return { state, cookie: `${state}.${until}.${keyedHash(`connect:${app}:${state}:${until}`)}` };
}
export function isConnect(app: string, cookie: string | undefined, state: string): boolean {
  const [saved = "", until = "", mark = ""] = (cookie ?? "").split(".");
  return state.length > 0 && same(saved, state) && Number(until) > Date.now() / 1000 && same(mark, keyedHash(`connect:${app}:${saved}:${until}`));
}
/** The address to register with each service. It has to match exactly. */
export const backTo = (app: string, origin: string = SITE) => `${origin}/auth/connect/${app}`;
/** On your own computer the address is the local one. */
export const originOf = (request: Request) => (process.env.VERCEL ? SITE : new URL(request.url).origin);
