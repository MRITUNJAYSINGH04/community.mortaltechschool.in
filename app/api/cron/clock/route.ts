/* The minute clock. Supabase calls this when there is work waiting: posts, auto DMs, follow-ups, replies or Sheet rows. */
import { after } from "next/server";
import { same } from "@/lib/session";
import { sheetReady, syncSheet } from "@/lib/sheet";
import { clockKey, daily, freshClock, runDue } from "@/lib/worker";

export const maxDuration = 300;

/** Our database calls this when a post or a message is due, or the Sheet is behind. It answers at once and works afterwards. It isn't a browser, so there is no origin to check, only the key. */
export async function POST(request: Request) {
  if (!same(request.headers.get("authorization") ?? "", `Bearer ${clockKey()}`)) return new Response("Not allowed", { status: 401 });
  const night = new URL(request.url).searchParams.has("daily");
  const tell = async () => { if (await sheetReady()) await syncSheet(); };
  // The Sheet goes first, and again at the end for what was sent in between.
  after(async () => { await tell(); if (night) await daily(); await runDue(); await tell(); await freshClock().catch((error: Error) => console.error("The clock couldn't be renewed:", error.message)); });
  return new Response("OK");
}
