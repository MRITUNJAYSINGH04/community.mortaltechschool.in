/* Google: sign-in, the connected Sheet, and sending mail from the owner's Gmail. */
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { createTransport } from "nodemailer";
import { appKeys } from "./apps.ts";
import { backTo } from "./connect.ts";
import type { Profile } from "./users.ts";
import { dropSetting, readSecret, readSetting, saveSetting } from "./settings.ts";

/**
 * Google sign-in, the Google Sheet and sending from Gmail all use the Google app the owner already made for YouTube.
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

async function whoIs(key: string) {
  const reply = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${key}` }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  return reply.ok ? ((await reply.json().catch(() => ({}))) as { email?: string; email_verified?: boolean; name?: string; picture?: string }) : {};
}
/** Null when Google hasn't checked that the email is theirs. */
export async function finishGoogle(code: string, verifier: string, origin: string): Promise<Profile | null> {
  const { access_token } = await token({ grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: backTo("youtube", origin) });
  const who = await whoIs(access_token);
  return who.email && who.email_verified === true ? { email: who.email.trim().toLowerCase(), provider: "Google", name: who.name ?? "", avatar: who.picture ?? "" } : null;
}

/** Asks the owner to let this site do one thing in their Google account. */
async function askLink(origin: string, state: string, scope: string, more: Record<string, string>): Promise<string | null> {
  const keys = await appKeys("youtube");
  return keys && `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: keys.id, redirect_uri: backTo("youtube", origin), response_type: "code", scope, state, access_type: "offline", ...more })}`;
}

// ---- The Sheet
/** Only reaches files this site made itself, so Google shows no warning. The site makes its own Sheet for that reason. */
const FILES = "https://www.googleapis.com/auth/drive.file";
export type SheetPlace = { id?: string; title?: string };
export const sheetLink = (origin: string, state: string) => askLink(origin, state, FILES, { prompt: "consent select_account" });
/** The same, for a Sheet the owner already has. Google shows that one file, and the owner picks it. Every other file stays closed to us. */
export const ownSheetLink = (origin: string, state: string, id: string) => askLink(origin, state, FILES, { prompt: "consent", trigger_onepick: "true", mimetypes: "application/vnd.google-apps.spreadsheet", file_ids: id });
/** The long ID in the middle of a Sheet's address, or "". */
export const sheetId = (link: string) => link.match(/^https:\/\/docs\.google\.com\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]{20,100})/)?.[1] ?? "";
/** Uses the Sheet that was picked. Without one it keeps the Sheet it had if this account can still write there, and otherwise makes one. */
export async function finishSheet(code: string, origin: string, picked?: string) {
  const { access_token, refresh_token, scope } = await token({ grant_type: "authorization_code", code, redirect_uri: backTo("youtube", origin) });
  if (!refresh_token || !scope?.includes(FILES)) throw new GoogleProblem("Google Drive wasn't allowed. Connect again and tick the box.");
  if (picked !== undefined) {
    if (!/^[\w-]{20,100}$/.test(picked)) throw new GoogleProblem("No Sheet was picked, so nothing changed. Try again and choose the Sheet on Google's page.");
    const { properties } = await api<{ properties: { title: string } }>(access_token, `/${picked}?fields=properties.title`);
    return saveSetting("google_sheet", { id: picked, title: properties.title }, refresh_token);
  }
  const before = (await readSetting<SheetPlace>("google_sheet")) ?? {};
  await saveSetting("google_sheet", before, refresh_token);
  if (!before.id || !(await api(access_token, `/${before.id}?fields=spreadsheetId`).then(() => true, () => false))) await makeSheet(access_token);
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

// ---- Big videos, kept in the owner's Drive until they have been posted
let driveToken: { value: string; until: number; account: string } | null = null;
/** The Sheet's connection also lets this site keep its own files in the same Drive. It can't see any other file there. */
export const driveReady = async () => Boolean(await readSecret("google_sheet"));
async function drive(route: string, options: RequestInit & { headers?: Record<string, string> } = {}): Promise<Response> {
  const account = (await readSecret("google_sheet")) ?? "";
  if (driveToken?.account !== account || driveToken.until < Date.now()) driveToken = { value: await access(), until: Date.now() + 45 * 60_000, account };
  const reply = await fetch(`https://www.googleapis.com/${route}`, { cache: "no-store", ...options, headers: { ...options.headers, Authorization: `Bearer ${driveToken.value}` } });
  if (reply.ok || (reply.status === 404 && options.method === "DELETE")) return reply; // deleting what is already gone is fine
  const why = ((await reply.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message ?? "";
  if (reply.status === 401) driveToken = null;
  throw new GoogleProblem(/has not been used|is disabled/i.test(why) ? "Turn on the Google Drive API in Google Cloud first." : /quota|storage/i.test(why) ? "Your Google Drive is full. Make some room there first." : `Google Drive refused this (${reply.status}).`);
}
/** An address the browser sends one file to, in pieces, and the ID the file will have. */
export async function startDrive(file: { name: string; type: string; size: number }, origin: string): Promise<{ id: string; url: string }> {
  const { ids: [id] } = (await (await drive("drive/v3/files/generateIds?count=1", { signal: AbortSignal.timeout(15_000) })).json()) as { ids: [string] };
  const reply = await drive("upload/drive/v3/files?uploadType=resumable&fields=id", {
    method: "POST", signal: AbortSignal.timeout(15_000), headers: { "Content-Type": "application/json", "X-Upload-Content-Type": file.type, "X-Upload-Content-Length": String(file.size), Origin: origin },
    body: JSON.stringify({ id, name: `Mortal Tech School post: ${file.name}`, mimeType: file.type }),
  });
  const url = reply.headers.get("location");
  if (!url) throw new GoogleProblem("Google Drive didn't start the upload. Try again.");
  return { id, url };
}
export const driveSize = async (id: string) => Number(((await (await drive(`drive/v3/files/${id}?fields=size`, { signal: AbortSignal.timeout(15_000) })).json()) as { size?: string }).size ?? 0);
export const readDrive = (id: string, range?: string) => drive(`drive/v3/files/${id}?alt=media`, { signal: AbortSignal.timeout(280_000), ...(range && { headers: { Range: range } }) });
export const deleteDrive = (id: string) => drive(`drive/v3/files/${id}`, { method: "DELETE", signal: AbortSignal.timeout(15_000) });

/** A new Sheet in the owner's Drive. Nobody else can open it unless the owner shares it. */
export async function makeSheet(key?: string): Promise<string> {
  const sheet = await api<{ spreadsheetId: string; properties: { title: string } }>(key ?? (await access()), "", { properties: { title: "Mortal Tech School: users and orders" } });
  await saveSetting("google_sheet", { id: sheet.spreadsheetId, title: sheet.properties.title });
  return sheet.properties.title;
}

// ---- Sending email from the owner's Gmail
const SEND = "https://www.googleapis.com/auth/gmail.send";
export const mailLink = (origin: string, state: string, address: string) => askLink(origin, state, `openid email ${SEND}`, { prompt: "consent", login_hint: address });
export async function finishMail(code: string, origin: string): Promise<string> {
  const { access_token, refresh_token, scope } = await token({ grant_type: "authorization_code", code, redirect_uri: backTo("youtube", origin) });
  if (!refresh_token || !scope?.includes(SEND)) throw new GoogleProblem("Sending email wasn't allowed. Connect again and tick the box.");
  const { email } = await whoIs(access_token);
  if (!email) throw new GoogleProblem("Google didn't say which account this is. Try again.");
  await saveSetting("google_mail", { address: email }, refresh_token);
  return email;
}
/** The address that sends for the site, or null. */
export const mailFrom = async () => ((await readSecret("google_mail")) ? ((await readSetting<{ address: string }>("google_mail"))?.address ?? null) : null);
export const forgetMail = () => dropSetting("google_mail");
/** False when no Gmail is connected. It can only send: it never reads the mailbox. */
export async function sendGmail(to: string, subject: string, text: string): Promise<boolean> {
  const [refresh, address] = await Promise.all([readSecret("google_mail"), mailFrom()]);
  if (!refresh || !address) return false;
  const { access_token } = await token({ grant_type: "refresh_token", refresh_token: refresh });
  const { message } = await createTransport({ streamTransport: true, buffer: true }).sendMail({ from: { name: "Mortal Tech School", address }, to, subject, text });
  const reply = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", { method: "POST", headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" }, body: JSON.stringify({ raw: (message as Buffer).toString("base64url") }), cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (reply.ok) return true;
  const why = ((await reply.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message ?? "";
  throw new GoogleProblem(/has not been used|is disabled/i.test(why) ? "Turn on the Gmail API in Google Cloud first." : reply.status === 429 ? "Gmail's daily limit is reached. It works again tomorrow." : `Gmail refused the email (${reply.status}).`);
}

type Cell = string | number | boolean | null;
/** Text stays text, so a name that starts with = can't become a formula. */
const cellOf = (v: Cell) => (v === null || v === "" ? {} : { userEnteredValue: typeof v === "number" ? { numberValue: v } : typeof v === "boolean" ? { boolValue: v } : { stringValue: v } });
export type Push = { newest?: boolean; hideKey?: boolean; name: string; headers: string[]; rows: Cell[][]; remove: string[] };
/** A column's letters: 0 is A, 26 is AA. */
export const letters = (n: number): string => (n < 26 ? "" : letters(Math.floor(n / 26) - 1)) + String.fromCharCode(65 + (n % 26));

const checked = new Map<string, number>();
/** The Sheet holds people's names, emails and payments, so nothing is sent while anyone with its link can open it. Asks Google the way a stranger would. */
async function mustBePrivate(id: string) {
  if (Date.now() - (checked.get(id) ?? 0) < 600_000) return;
  const reply = await fetch(`https://docs.google.com/spreadsheets/d/${id}/edit`, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (reply?.status === 200) throw new GoogleProblem("Anyone with the link can open this Sheet, and it would hold your customers' emails and phone numbers. In the Sheet press Share, set General access to Restricted, and it fills up by itself.");
  if (reply) checked.set(id, Date.now());
}

/** Writes rows into their tabs by key. Only our own tabs are touched, and only the rows that changed. */
export async function pushToGoogle(tabs: Push[]) {
  const { id } = (await readSetting<SheetPlace>("google_sheet")) ?? {};
  if (!id) throw new GoogleProblem("Choose a Google Sheet first.");
  await mustBePrivate(id);
  const key = await access(), at = `/${id}`, q = (name: string) => `'${name}'`;
  const about = () => api<{ sheets: { properties: { sheetId: number; title: string } }[] }>(key, `${at}?fields=sheets.properties(sheetId,title)`);
  let { sheets } = await about();
  const missing = tabs.filter((t) => !sheets.some((s) => s.properties.title === t.name));
  if (missing.length) {
    await api(key, `${at}:batchUpdate`, { requests: missing.map((t) => ({ addSheet: { properties: { title: t.name, gridProperties: { frozenRowCount: 1, columnCount: Math.max(26, t.headers.length) } } } })) });
    ({ sheets } = await about());
    const idOf = (name: string) => sheets.find((s) => s.properties.title === name)!.properties.sheetId;
    await api(key, `${at}:batchUpdate`, { requests: missing.flatMap((t) => [
      { repeatCell: { range: { sheetId: idOf(t.name), startRowIndex: 0, endRowIndex: 1 }, cell: { userEnteredFormat: { textFormat: { bold: true } } }, fields: "userEnteredFormat.textFormat.bold" } },
      { updateDimensionProperties: { range: { sheetId: idOf(t.name), dimension: "COLUMNS", startIndex: 0, endIndex: t.headers.length }, properties: { pixelSize: 170 }, fields: "pixelSize" } },
      ...(t.hideKey ? [{ updateDimensionProperties: { range: { sheetId: idOf(t.name), dimension: "COLUMNS", startIndex: 0, endIndex: 1 }, properties: { hiddenByUser: true }, fields: "hiddenByUser" } }] : []),
    ]) });
  }
  const { valueRanges } = await api<{ valueRanges: { values?: string[][] }[] }>(key, `${at}/values:batchGet?majorDimension=COLUMNS&${tabs.map((t) => `ranges=${encodeURIComponent(`${q(t.name)}!A:A`)}`).join("&")}`);
  const data: { updateCells: unknown }[] = [], removals: { deleteDimension: unknown }[] = [], openings: { insertDimension: unknown }[] = [];
  tabs.forEach((t, i) => {
    const keys = valueRanges[i]?.values?.[0] ?? [], sheetId = sheets.find((s) => s.properties.title === t.name)!.properties.sheetId;
    const put = (row: number, values: Cell[][]) => data.push({ updateCells: { start: { sheetId, rowIndex: row - 1, columnIndex: 0 }, rows: values.map((cells) => ({ values: cells.map(cellOf) })), fields: "userEnteredValue" } });
    const known = new Set(keys.slice(1).map(String)), top = t.newest && keys.length > 1 ? t.rows.filter((r) => !known.has(String(r[0]))) : [];
    // New rows at the top push the others down, so the others' places are worked out after that.
    const where = new Map(keys.map((k, n) => [String(k), n ? n + 1 + top.length : 1]));
    if (top.length) openings.push({ insertDimension: { range: { sheetId, dimension: "ROWS", startIndex: 1, endIndex: 1 + top.length }, inheritFromBefore: false } });
    top.toReversed().forEach((row, n) => where.set(String(row[0]), n + 2));
    put(1, [t.headers]);
    let last = Math.max(1, keys.length + top.length);
    const fresh: Cell[][] = [], first = last + 1;
    for (const row of t.rows) {
      const n = where.get(String(row[0]));
      if (n && n > 1) put(n, [row]); else { fresh.push(row); last++; }
    }
    if (fresh.length) put(first, t.newest ? fresh.toReversed() : fresh);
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
  // All of it or none of it, so a dropped connection can't leave empty rows behind or write a person twice.
  await api(key, `${at}:batchUpdate`, { requests: [...openings, ...grow, ...data, ...removals] });
}
