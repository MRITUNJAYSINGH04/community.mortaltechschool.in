/* The Telegram bot that links groups with the site's chat. */
import "server-only";
import { query } from "./db.ts";
import { keyedHash } from "./session.ts";
import { dropSetting, readSecret, readSetting, saveSetting } from "./settings.ts";
import { SITE } from "./site-url.ts";

export class TelegramError extends Error {}
/** Telegram sends this word with every update, so nobody else can pretend to be it. */
export const telegramWord = () => keyedHash("telegram").slice(0, 48);

async function call<T>(token: string, method: string, body: unknown = {}): Promise<T> {
  const reply = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(12_000) });
  const data = (await reply.json()) as { ok: boolean; result: T; description?: string };
  if (!data.ok) throw new TelegramError(reply.status === 401 || reply.status === 404 ? "Telegram doesn't know that key. Copy it again from BotFather." : `Telegram said: ${data.description}`);
  return data.result;
}

export async function connectTelegram(token: string): Promise<string> {
  if (!/^\d+:[\w-]{30,}$/.test(token)) throw new TelegramError("That doesn't look like a bot key. It is numbers, a colon, then letters.");
  const me = await call<{ username: string }>(token, "getMe");
  await call(token, "setWebhook", { url: `${SITE}/api/telegram`, secret_token: telegramWord(), allowed_updates: ["message", "channel_post", "my_chat_member"] });
  await saveSetting("telegram", { username: me.username }, token);
  return me.username;
}
/** Telegram stops sending us what people write, and the key is forgotten. */
export async function forgetTelegram() {
  const token = await readSecret("telegram");
  if (token) await call(token, "deleteWebhook").catch((error: Error) => console.error("Telegram wasn't told:", error.message));
  await dropSetting("telegram");
}
export const telegramBot = async () => (await readSetting<{ username: string }>("telegram"))?.username ?? null;
export const listChats = () => query<{ id: string; title: string }>("select id, title from telegram_chats where active order by title");

export async function sendToTelegram(chat: string, text: string) {
  const token = await readSecret("telegram");
  if (token) await call(token, "sendMessage", { chat_id: chat, text: text.slice(0, 4096), link_preview_options: { is_disabled: true } });
}

type Chat = { id: number; title?: string; type: string };
type Message = { chat: Chat; text?: string; caption?: string; from?: { is_bot?: boolean; first_name?: string; last_name?: string }; migrate_to_chat_id?: number };
export type Update = { message?: Message; channel_post?: Message; my_chat_member?: { chat: Chat; new_chat_member: { status: string } } };

const know = (chat: Chat, active: boolean) => query("insert into telegram_chats (id, title, active) values ($1, $2, $3) on conflict (id) do update set title = excluded.title, active = excluded.active", [String(chat.id), (chat.title ?? "Group").slice(0, 200), active]);
/** Remembers the groups our bot is in, and copies what people write there into the linked channel. */
export async function onTelegram(update: Update) {
  const change = update.my_chat_member;
  if (change && change.chat.type !== "private") return know(change.chat, !["left", "kicked"].includes(change.new_chat_member.status));
  const m = update.message ?? update.channel_post;
  if (!m || m.chat.type === "private") return;
  if (m.migrate_to_chat_id) { // a group that grew into a "supergroup" gets a new number
    await query("update channels set telegram_chat = $2 where telegram_chat = $1", [String(m.chat.id), String(m.migrate_to_chat_id)]);
    await know(m.chat, false);
    return know({ ...m.chat, id: m.migrate_to_chat_id }, true);
  }
  await know(m.chat, true);
  const body = (m.text ?? m.caption ?? "").trim();
  if (!body || m.from?.is_bot) return;
  const name = [m.from?.first_name, m.from?.last_name].filter(Boolean).join(" ").slice(0, 80) || (m.chat.title ?? "Telegram").slice(0, 80);
  await query("insert into chat_messages (channel_id, name, body, origin) select id, $2, $3, 'telegram' from channels where telegram_chat = $1", [String(m.chat.id), name, body.slice(0, 4000)]);
}
