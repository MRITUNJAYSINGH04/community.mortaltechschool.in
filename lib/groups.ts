/* Communities, their channels and their chat. */
import "server-only";
import { query, tx } from "./db.ts";
import type { GROUP_KINDS } from "./group-links.ts";
import type { Viewer } from "./session.ts";
import { hasAccount } from "./session.ts";
import { sendToTelegram } from "./telegram.ts";

export type Channel = { id: string | null; name: string; topic: string; locked: boolean; telegram: string | null };
export type GroupLink = { kind: keyof typeof GROUP_KINDS; label: string; url: string };
export type Group = { id: string; slug: string; title: string; about: string; cover: string; access: "open" | "buyers"; productId: string | null; product: string | null; links: GroupLink[]; published: boolean; channels: (Channel & { id: string })[]; messages: number };
const GROUP = `select g.id, g.slug, g.title, g.about, g.cover, g.access, g.product_id as "productId", (select title from products p where p.id = g.product_id) as product, g.links, g.published,
  coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'topic', c.topic, 'locked', c.locked, 'telegram', c.telegram_chat) order by c.position) from channels c where c.community_id = g.id), '[]') as channels,
  (select count(*)::int from chat_messages m join channels c on c.id = m.channel_id where c.community_id = g.id and not m.hidden) as messages from communities g`;
export const listGroups = (onlyPublished: boolean) => query<Group>(`${GROUP} where g.published or not $1 order by g.position, g.created_at`, [onlyPublished]);
export const getGroup = async (slug: string) => (await query<Group>(`${GROUP} where g.slug = $1`, [slug]))[0] ?? null;

/** Anyone with an account can enter an open one. The others need the product, or any purchase when none is named. */
export async function mayEnter(viewer: Viewer | null, group: Pick<Group, "access" | "productId">): Promise<boolean> {
  if (!hasAccount(viewer)) return false;
  const [row] = await query<{ blocked: boolean; buyer: boolean }>(
    `select exists (select 1 from users where email = $1 and status = 'blocked') as blocked,
       exists (select 1 from enrolments e where e.revoked_at is null and (e.expires_at is null or e.expires_at > now()) and ((e.email = $1 and $3::boolean) or e.account = $4::uuid) and ($2::uuid is null or e.product_id = $2::uuid or exists (select 1 from bundle_items b where b.bundle_id = e.product_id and b.product_id = $2::uuid))) as buyer`,
    [viewer.email, group.productId, !viewer.orderId, viewer.orderId ? viewer.orderId.replace(/^acct_/, "") : null]);
  return !row!.blocked && (group.access === "open" || row!.buyer);
}
export const channelOf = async (id: string) => (await query<{ id: string; locked: boolean; telegram: string | null; published: boolean; access: Group["access"]; productId: string | null }>(`select c.id, c.locked, c.telegram_chat as telegram, g.published, g.access, g.product_id as "productId" from channels c join communities g on g.id = c.community_id where c.id = $1`, [id]))[0] ?? null;

export type ChatMessage = { id: number; name: string; body: string; team: boolean; origin: string; mine: boolean; hidden: boolean; at: string };
/** The newest 80, or what came after the last one seen. Nobody's email is ever included. */
export const readMessages = (channel: string, after: number, me: string, hiddenToo = false) =>
  query<ChatMessage>("select * from (select id::float8 as id, name, body, team, origin, email <> '' and email = $3 as mine, hidden, at from chat_messages where channel_id = $1 and id > $2 and (not hidden or $4) order by id desc limit 80) m order by id", [channel, after, me, hiddenToo]);
export async function saveMessage(channel: { id: string; telegram: string | null }, m: { email: string; name: string; body: string; team: boolean }) {
  await query("insert into chat_messages (channel_id, email, name, body, team) values ($1,$2,$3,$4,$5)", [channel.id, m.email, m.name, m.body, m.team]);
  return () => (channel.telegram ? sendToTelegram(channel.telegram, m.team ? m.body : `${m.name}: ${m.body}`).catch((error: Error) => console.error("Telegram:", error.message)) : Promise.resolve());
}
export const hideMessage = (id: number, hidden: boolean) => query("update chat_messages set hidden = $2 where id = $1 returning id", [id, hidden]);

export type GroupInput = Omit<Group, "product" | "channels" | "messages" | "id"> & { id: string | null; channels: Channel[] };
export async function saveGroup(g: GroupInput): Promise<"saved" | "slug" | "missing"> {
  return tx(async (run) => {
    if ((await run("select 1 from communities where slug = $1 and id is distinct from $2::uuid", [g.slug, g.id])).length) return "slug";
    const values = [g.slug, g.title, g.about, g.cover, g.access, g.productId, JSON.stringify(g.links), g.published];
    const [row] = g.id
      ? await run<{ id: string }>("update communities set slug=$1, title=$2, about=$3, cover=$4, access=$5, product_id=$6, links=$7::jsonb, published=$8 where id = $9 returning id", [...values, g.id])
      : await run<{ id: string }>("insert into communities (slug, title, about, cover, access, product_id, links, published, position) values ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,(select coalesce(max(position), 0) + 1 from communities)) returning id", values);
    if (!row) return "missing";
    const kept: string[] = [];
    for (const [i, c] of g.channels.entries()) {
      const [done] = c.id
        ? await run<{ id: string }>("update channels set name=$3, topic=$4, locked=$5, telegram_chat=$6, position=$7 where id = $1 and community_id = $2 returning id", [c.id, row.id, c.name, c.topic, c.locked, c.telegram, i])
        : await run<{ id: string }>("insert into channels (community_id, name, topic, locked, telegram_chat, position) values ($1,$2,$3,$4,$5,$6) returning id", [row.id, c.name, c.topic, c.locked, c.telegram, i]);
      if (done) kept.push(done.id);
    }
    await run("delete from channels where community_id = $1 and id not in (select value::uuid from jsonb_array_elements_text($2::jsonb))", [row.id, JSON.stringify(kept)]);
    return "saved";
  });
}
export const removeGroup = async (id: string) => (await query<{ title: string }>("delete from communities where id = $1 returning title", [id]))[0];
