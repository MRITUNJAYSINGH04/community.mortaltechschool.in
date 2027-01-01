/* Saves drafts and published versions of the site's look. */
import "server-only";
import { query, tx } from "./db.ts";
import type { SiteContent } from "./site-content.ts";
import { log } from "./store.ts";

/** Every publish keeps its own copy, so any of them can be brought back. The newest one is what visitors see. */
const DRAFT = "site_draft";
const KEEP = 30;

export const getPublished = async () => (await query<{ content: unknown }>("select content from site_versions order by at desc limit 1"))[0]?.content ?? null;
export const getDraft = async () => { const [row] = await query<{ value: string }>("select value from admin_state where key = $1", [DRAFT]); return row ? (JSON.parse(row.value) as unknown) : null; };
export const saveDraft = (content: SiteContent) =>
  query("insert into admin_state (key, value) values ($1, $2) on conflict (key) do update set value = excluded.value, at = now()", [DRAFT, JSON.stringify(content)]);

export const discardDraft = () => query("delete from admin_state where key = $1", [DRAFT]);

export const publishSite = (content: SiteContent) =>
  tx(async (run) => {
    await run("insert into site_versions (content) values ($1::jsonb)", [JSON.stringify(content)]);
    await run("delete from admin_state where key = $1", [DRAFT]);
    await run("delete from site_versions where id not in (select id from site_versions order by at desc limit $1::int)", [KEEP]);
    await log("Published the site's appearance", content.hero.title, run);
  });

export type Version = { id: string; at: Date; title: string };
export const listVersions = () => query<Version>("select id, at, content -> 'hero' ->> 'title' as title from site_versions order by at desc limit 10");
export const getVersion = async (id: string) => (await query<{ content: unknown }>("select content from site_versions where id = $1", [id]))[0]?.content ?? null;
