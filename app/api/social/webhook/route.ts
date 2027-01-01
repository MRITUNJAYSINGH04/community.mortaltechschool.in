/* Instagram tells us here about new comments and messages, within seconds. */
import { after } from "next/server";
import { appKeys } from "@/lib/apps";
import { onComment, onMessage } from "@/lib/auto-dm";
import { isSigned, keyedHash, same } from "@/lib/session";
import { runDue } from "@/lib/worker";

export const maxDuration = 300;

type Change = { field: string; value?: { id?: string; comment_id?: string; text?: string; from?: { id?: string; username?: string }; media?: { id?: string } } };
type Written = { sender?: { id?: string }; timestamp?: number; postback?: { mid?: string; title?: string }; message?: { mid?: string; text?: string; is_echo?: boolean; is_self?: boolean; is_deleted?: boolean; reply_to?: { story?: unknown }; attachments?: { type: string }[] } };

/** Meta checks the address once with a word only we know. */
export function GET(request: Request) {
  const asked = new URL(request.url).searchParams;
  return asked.get("hub.mode") === "subscribe" && same(asked.get("hub.verify_token") ?? "", keyedHash("meta-webhook").slice(0, 32))
    ? new Response(asked.get("hub.challenge") ?? "", { headers: { "Content-Type": "text/plain" } }) : new Response("Not allowed", { status: 403 });
}

/** Instagram tells us about a new comment or message. */
export async function POST(request: Request) {
  const raw = await request.text(), signature = request.headers.get("x-hub-signature-256")?.replace(/^sha256=/, "");
  const keys = await appKeys("instagram");
  if (!isSigned(raw, signature, keys?.secret)) return new Response("Bad signature", { status: 401 });
  const { entry = [] } = JSON.parse(raw) as { entry?: { id: string; changes?: Change[]; messaging?: Written[] }[] };
  for (const e of entry) {
    for (const { field, value: v } of e.changes ?? []) {
      const id = v?.id ?? v?.comment_id;
      if ((field === "comments" || field === "live_comments") && id && v?.media?.id) await onComment(String(e.id), { id, text: v.text ?? "", username: v.from?.username ?? "", from: v.from?.id ?? "", media: v.media.id, at: new Date() }, field === "comments" ? "comment" : "live");
    }
    for (const { sender, timestamp, message: m, postback } of e.messaging ?? []) {
      const id = m?.mid ?? postback?.mid, kinds = m?.attachments?.map((x) => x.type) ?? [];
      if (!sender?.id || !id || m?.is_echo || m?.is_self || m?.is_deleted) continue;
      const kind = m?.reply_to?.story ? "story" : kinds.some((k) => /^(share|ig_post|ig_reel|reel)$/.test(k)) ? "share" : kinds.includes("story_mention") ? "other" : "dm";
      await onMessage(String(e.id), { id, from: String(sender.id), username: "", text: m?.text ?? postback?.title ?? "", at: new Date(timestamp ?? Date.now()), kind });
    }
  }
  after(() => runDue(60));
  return new Response("OK");
}
