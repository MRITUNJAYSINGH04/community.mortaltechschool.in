/* Keeps connecting an account safe while the admin is away on the other site. */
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
/** The pages a connection can start from, and go back to. */
const STARTS = ["auto-dm", "youtube"];
const HOMES: Record<string, string> = { accounts: "/admin/social/accounts", "auto-dm": "/admin/social/auto-dm", youtube: "/admin/social/youtube", inbox: "/admin/inbox" };
export const homeOf = (app: string, from: string | null | undefined) => HOMES[app === "outlook" ? "inbox" : from && STARTS.includes(from) ? from : "accounts"]!;
/** Only picks between our own pages, so it doesn't need to be secret. */
export const fromOf = (cookie: string | undefined) => cookie?.split(".")[3];
export function startConnect(app: string, from = "") {
  const state = randomBytes(18).toString("base64url"), until = Math.floor(Date.now() / 1000) + 600;
  return { state, cookie: `${state}.${until}.${keyedHash(`connect:${app}:${state}:${until}`)}.${STARTS.includes(from) ? from : ""}` };
}
export function isConnect(app: string, cookie: string | undefined, state: string): boolean {
  const [saved = "", until = "", mark = ""] = (cookie ?? "").split(".");
  return state.length > 0 && same(saved, state) && Number(until) > Date.now() / 1000 && same(mark, keyedHash(`connect:${app}:${saved}:${until}`));
}
/** The address to register with each service. It has to match exactly. */
export const backTo = (app: string, origin: string = SITE) => `${origin}/auth/connect/${app}`;
/** On your own computer the address is the local one. */
export const originOf = (request: Request) => (process.env.VERCEL ? SITE : new URL(request.url).origin);
