import { after } from "next/server";
import { same } from "@/lib/session";
import { clockKey, daily, runDue } from "@/lib/worker";

export const maxDuration = 300;

/** Our database calls this when a post or a message is due. It answers at once and works afterwards. It isn't a browser, so there is no origin to check, only the key. */
export async function POST(request: Request) {
  if (!same(request.headers.get("authorization") ?? "", `Bearer ${clockKey()}`)) return new Response("Not allowed", { status: 401 });
  const night = new URL(request.url).searchParams.has("daily");
  after(async () => { if (night) await daily(); await runDue(); });
  return new Response("OK");
}
