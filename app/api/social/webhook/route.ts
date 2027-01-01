import { after } from "next/server";
import { appKeys } from "@/lib/apps";
import { onComment } from "@/lib/auto-dm";
import { isSigned, keyedHash, same } from "@/lib/session";
import { runDue } from "@/lib/worker";

export const maxDuration = 300;

type Change = { field: string; value?: { id?: string; text?: string; from?: { id?: string; username?: string }; media?: { id?: string } } };

/** Meta checks the address once with a word only we know. */
export function GET(request: Request) {
  const asked = new URL(request.url).searchParams;
  return asked.get("hub.mode") === "subscribe" && same(asked.get("hub.verify_token") ?? "", keyedHash("meta-webhook").slice(0, 32))
    ? new Response(asked.get("hub.challenge") ?? "", { headers: { "Content-Type": "text/plain" } }) : new Response("Not allowed", { status: 403 });
}

/** Instagram tells us about a new comment. */
export async function POST(request: Request) {
  const raw = await request.text(), signature = request.headers.get("x-hub-signature-256")?.replace(/^sha256=/, "");
  const keys = await appKeys("instagram");
  if (!isSigned(raw, signature, keys?.secret)) return new Response("Bad signature", { status: 401 });
  const { entry = [] } = JSON.parse(raw) as { entry?: { id: string; time?: number; changes?: Change[] }[] };
  for (const e of entry)
    for (const { field, value: v } of e.changes ?? [])
      if (field === "comments" && v?.id && v.media?.id) await onComment(String(e.id), { id: v.id, text: v.text ?? "", username: v.from?.username ?? "", from: v.from?.id ?? "", media: v.media.id, at: new Date() });
  after(() => runDue(60));
  return new Response("OK");
}
