/* Short links. */
import "server-only";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { TAKEN } from "./certificate-path.ts";
import { allow, query } from "./db.ts";

/** A long address behind a short one of ours, such as mortaltechschool.in/451. */
export type ShortLink = { code: string; url: string; title: string; clicks: number; last_click: Date | null; created_at: Date };

const CODE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const shortCode = z.string().trim().toLowerCase().max(40, "Keep it under 40 letters.").regex(CODE, "Use letters, numbers and dashes, without spaces.").refine((c) => !TAKEN.has(c), "The site already uses that word. Choose another one.");
/** People often paste an address without https:// in front. */
const url = z.string().trim().min(1, "Paste the long link first.").max(4000).transform((v) => (/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`)).refine((v) => /^https?:\/\/[^/\s]+\.[^/\s]+/i.test(v) && URL.canParse(v), "That doesn't look like a link. It should start with https://.");
export const ShortLinkShape = z.object({ url, title: z.string().trim().max(100), code: z.union([z.literal(""), shortCode]) });

export const listShortLinks = () => query<ShortLink>("select code, url, title, clicks, last_click, created_at from short_links order by created_at desc limit 1000");

/** Takes the word asked for, or finds a free number: three digits while there are some, then four, then five. Null when the word is taken. */
export async function addShortLink(link: z.infer<typeof ShortLinkShape>): Promise<string | null> {
  const add = async (code: string) => (await query<{ code: string }>("insert into short_links (code, url, title) values ($1, $2, $3) on conflict (code) do nothing returning code", [code, link.url, link.title]))[0]?.code ?? null;
  if (link.code) return add(link.code);
  for (const [low, high, tries] of [[100, 1000, 12], [1000, 10_000, 12], [10_000, 100_000, 20]] as const)
    for (let i = 0; i < tries; i++) { const code = await add(String(randomInt(low, high))); if (code) return code; }
  return null;
}
/** False when the new word is taken. Clicks stay with the link. */
export const editShortLink = async (from: string, link: z.infer<typeof ShortLinkShape>) =>
  (await query("update short_links set code = $2, url = $3, title = $4 where code = $1 and ($1 = $2 or not exists (select 1 from short_links where code = $2)) returning code", [from, link.code || from, link.url, link.title])).length > 0;
export const removeShortLink = async (code: string) => (await query<{ url: string }>("delete from short_links where code = $1 returning url", [code]))[0];

/** Where a short address leads, or null. Link previews made by WhatsApp and others don't count as clicks, and neither does one person pressing it again and again. */
export async function openShortLink(code: string, agent: string, ip: string): Promise<string | null> {
  const name = code.toLowerCase();
  if (name.length > 40 || !CODE.test(name)) return null;
  const real = !/bot|crawl|spider|preview|headless|facebookexternalhit|whatsapp|slurp/i.test(agent) && (await allow(`link:${ip}:${name}`, 5, 60));
  const [link] = await query<{ url: string }>(real ? "update short_links set clicks = clicks + 1, last_click = now() where code = $1 returning url" : "select url from short_links where code = $1", [name]);
  return link?.url ?? null;
}
