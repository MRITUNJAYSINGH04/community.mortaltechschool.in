/* Telegram tells us here about messages in the linked groups. */
import { onTelegram, telegramWord, type Update } from "@/lib/telegram";
import { same } from "@/lib/session";

export async function POST(request: Request) {
  if (!same(request.headers.get("x-telegram-bot-api-secret-token") ?? "", telegramWord())) return new Response("Not allowed", { status: 401 });
  await onTelegram((await request.json()) as Update);
  return new Response("OK");
}
