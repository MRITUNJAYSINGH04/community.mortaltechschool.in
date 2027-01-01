import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { appKeys } from "./apps.ts";
import { backTo } from "./connect.ts";
import type { Profile } from "./users.ts";
import { dropSetting, readSecret, readSetting, saveSetting } from "./settings.ts";
import { sheetIdOf } from "./google-sheet-id.ts";

/**
 * Google sign-in and the Google Sheet both use the Google app the owner already made for YouTube.
 * Everything comes back to that app's one address, /auth/connect/youtube, which then sorts out what was asked for.
 */
export class GoogleProblem extends Error {}
const TOKEN = "https://oauth2.googleapis.com/token";

async function token(form: Record<string, string>): Promise<{ access_token: string; refresh_token?: string; scope?: string }> {
  const keys = await appKeys("youtube");
  if (!keys) throw new GoogleProblem("Add the Google app under Connections first.");
  const reply = await fetch(TOKEN, { method: "POST", body: new URLSearchParams({ client_id: keys.id, client_secret: keys.secret, ...form }), cache: "no-store", signal: AbortSignal.timeout(15_000) });
  const data = (await reply.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; scope?: string; error?: string };
  if (!reply.ok || !data.access_token) throw new GoogleProblem(data.error === "invalid_grant" ? "Google ended the connection. Connect it again." : "Google didn't accept the request. Try again.");
  return { ...data, access_token: data.access_token };
}

// ---- Sign up and sign in
export const googleLogin = async () => Boolean((await readSetting<{ on?: boolean }>("google_login"))?.on && (await appKeys("youtube")));
export const setGoogleLogin = (on: boolean) => saveSetting("google_login", { on });

export async function startGoogle(origin: string): Promise<{ href: string; verifier: string; state: string } | null> {
  const keys = await appKeys("youtube");
  if (!keys) return null;
  const verifier = randomBytes(48).toString("base64url"), state = randomBytes(18).toString("base64url");
  const query = { client_id: keys.id, redirect_uri: backTo("youtube", origin), response_type: "code", scope: "openid email profile", state, prompt: "select_account", code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256" };
  return { href: `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams(query)}`, verifier, state };
}

/** Null when Google hasn't checked that the email is theirs. */
export async function finishGoogle(code: string, verifier: string, origin: string): Promise<Profile | null> {
  const { access_token } = await token({ grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: backTo("youtube", origin) });
  const reply = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${access_token}` }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  const who = (await reply.json().catch(() => ({}))) as { email?: string; email_verified?: boolean; name?: string; picture?: string };
  return reply.ok && who.email && who.email_verified === true ? { email: who.email.trim().toLowerCase(), provider: "Google", name: who.name ?? "", avatar: who.picture ?? "" } : null;
}

// ---- The Sheet
const SCOPE = "https://www.googleapis.com/auth/spreadsheets";
export type SheetPlace = { id?: string; title?: string };
export async function sheetLink(origin: string, state: string): Promise<string | null> {
  const keys = await appKeys("youtube");
  return keys && `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: keys.id, redirect_uri: backTo("youtube", origin), response_type: "code", scope: SCOPE, state, access_type: "offline", prompt: "consent select_account" })}`;
}
export async function finishSheet(code: string, origin: string) {
  const { refresh_token, scope } = await token({ grant_type: "authorization_code", code, redirect_uri: backTo("youtube", origin) });
  if (!refresh_token || !scope?.includes(SCOPE)) throw new GoogleProblem("Google Sheets wasn't allowed. Connect again and tick the box for Google Sheets.");
  await saveSetting("google_sheet", (await readSetting<SheetPlace>("google_sheet")) ?? {}, refresh_token);
}
/** Null until an account is connected. The `id` is missing until a Sheet is chosen. */
export const sheetPlace = async () => ((await readSecret("google_sheet")) ? ((await readSetting<SheetPlace>("google_sheet")) ?? {}) : null);
export const forgetSheet = () => dropSetting("google_sheet");

async function api<T>(key: string, path: string, body?: unknown, method = body ? "POST" : "GET"): Promise<T> {
  const reply = await fetch(`https://sheets.googleapis.com/v4/spreadsheets${path}`, { method, headers: { Authorization: `Bearer ${key}`, ...(body !== undefined && { "Content-Type": "application/json" }) }, ...(body !== undefined && { body: JSON.stringify(body) }), cache: "no-store", signal: AbortSignal.timeout(30_000) });
  const data = (await reply.json().catch(() => ({}))) as T & { error?: { message?: string } };
  if (reply.ok) return data;
  const why = data.error?.message ?? "";
  throw new GoogleProblem(/has not been used|is disabled/i.test(why) ? "Turn on the Google Sheets API in Google Cloud first." : reply.status === 403 ? "The connected Google account can't edit that Sheet." : reply.status === 404 ? "That Sheet wasn't found. Check the link." : reply.status === 429 ? "Google asked us to slow down. The rest goes next time." : `Google Sheets refused the change (${reply.status}).`);
}
const access = async () => {
  const refresh = await readSecret("google_sheet");
  if (!refresh) throw new GoogleProblem("The Google Sheet isn't connected.");
  return (await token({ grant_type: "refresh_token", refresh_token: refresh })).access_token;
};

/** Uses the Sheet behind this link, or makes a new one when there is no link. */
export async function chooseSheet(link: string): Promise<string> {
  const key = await access(), id = link ? sheetIdOf(link) : null;
  if (link && !id) throw new GoogleProblem("That isn't a Google Sheets link. It looks like https://docs.google.com/spreadsheets/d/…");
  const sheet = id ? await api<{ spreadsheetId: string; properties: { title: string } }>(key, `/${id}?fields=spreadsheetId,properties.title`) : await api<{ spreadsheetId: string; properties: { title: string } }>(key, "", { properties: { title: "Database Mortal Tech School" } });
  // Students' names and emails go in here. Google gives a copy to anyone at all when a Sheet is open to everyone with the link.
  if (id && (await fetch(`https://docs.google.com/spreadsheets/d/${id}/export?format=csv`, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(10_000) }).then((r) => r.ok || r.headers.get("location")?.includes("googleusercontent.com"), () => false)))
    throw new GoogleProblem("Anyone with the link can open that Sheet, and students' emails would be in it. In Google Sheets, press Share, set General access to Restricted, and try again.");
  await saveSetting("google_sheet", { id: sheet.spreadsheetId, title: sheet.properties.title });
  return sheet.properties.title;
}

type Cell = string | number | boolean | null;
export type Push = { name: string; headers: string[]; rows: Cell[][]; remove: string[] };
/** A column's letters: 0 is A, 26 is AA. */
export const letters = (n: number): string => (n < 26 ? "" : letters(Math.floor(n / 26) - 1)) + String.fromCharCode(65 + (n % 26));

/** Writes rows into their tabs by key. Only our own tabs are touched, and only the rows that changed. */
export async function pushToGoogle(tabs: Push[]) {
  const { id } = (await readSetting<SheetPlace>("google_sheet")) ?? {};
  if (!id) throw new GoogleProblem("Choose a Google Sheet first.");
  const key = await access(), at = `/${id}`, q = (name: string) => `'${name}'`;
  const about = () => api<{ sheets: { properties: { sheetId: number; title: string } }[] }>(key, `${at}?fields=sheets.properties(sheetId,title)`);
  let { sheets } = await about();
  const missing = tabs.filter((t) => !sheets.some((s) => s.properties.title === t.name));
  if (missing.length) {
    await api(key, `${at}:batchUpdate`, { requests: missing.map((t) => ({ addSheet: { properties: { title: t.name, gridProperties: { frozenRowCount: 1, columnCount: Math.max(26, t.headers.length) } } } })) });
    ({ sheets } = await about());
  }
  const { valueRanges } = await api<{ valueRanges: { values?: string[][] }[] }>(key, `${at}/values:batchGet?majorDimension=COLUMNS&${tabs.map((t) => `ranges=${encodeURIComponent(`${q(t.name)}!A:A`)}`).join("&")}`);
  const data: { range: string; values: Cell[][] }[] = [], removals: { deleteDimension: unknown }[] = [];
  tabs.forEach((t, i) => {
    const keys = valueRanges[i]?.values?.[0] ?? [], where = new Map(keys.map((k, n) => [String(k), n + 1])), end = letters(t.headers.length - 1);
    data.push({ range: `${q(t.name)}!A1:${end}1`, values: [t.headers] });
    let last = Math.max(1, keys.length);
    const fresh: Cell[][] = [], first = last + 1;
    for (const row of t.rows) {
      const n = where.get(String(row[0]));
      if (n && n > 1) data.push({ range: `${q(t.name)}!A${n}:${end}${n}`, values: [row] }); else { fresh.push(row); last++; }
    }
    if (fresh.length) data.push({ range: `${q(t.name)}!A${first}:${end}${last}`, values: fresh });
    const sheetId = sheets.find((s) => s.properties.title === t.name)!.properties.sheetId;
    // From the bottom up, so taking one row out doesn't move the next one.
    for (const n of t.remove.map((k) => where.get(k) ?? 0).filter((n) => n > 1).sort((a, b) => b - a)) removals.push({ deleteDimension: { range: { sheetId, dimension: "ROWS", startIndex: n - 1, endIndex: n } } });
  });
  // Rows past the end of a tab have to exist before they can be written.
  const room = tabs.map((t, i) => ({ sheetId: sheets.find((s) => s.properties.title === t.name)!.properties.sheetId, need: Math.max(1, valueRanges[i]?.values?.[0]?.length ?? 0) + t.rows.length }));
  const { sheets: grid } = await api<{ sheets: { properties: { sheetId: number; gridProperties: { rowCount: number; columnCount: number } } }[] }>(key, `${at}?fields=sheets.properties(sheetId,gridProperties)`);
  const grow = room.flatMap(({ sheetId, need }, i) => {
    const now = grid.find((s) => s.properties.sheetId === sheetId)!.properties.gridProperties, wide = tabs[i]!.headers.length;
    return [...(now.rowCount < need ? [{ appendDimension: { sheetId, dimension: "ROWS", length: need - now.rowCount + 500 } }] : []), ...(now.columnCount < wide ? [{ appendDimension: { sheetId, dimension: "COLUMNS", length: wide - now.columnCount } }] : [])];
  });
  if (grow.length) await api(key, `${at}:batchUpdate`, { requests: grow });
  // RAW keeps text as text, so a name that starts with = can't become a formula.
  await api(key, `${at}/values:batchUpdate`, { valueInputOption: "RAW", data });
  if (removals.length) await api(key, `${at}:batchUpdate`, { requests: removals });
}
