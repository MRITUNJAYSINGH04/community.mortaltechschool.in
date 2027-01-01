/* The daily job, set in vercel.json. */
import { after } from "next/server";
import { answer, Problem } from "@/lib/http";
import { same } from "@/lib/session";
import { sheetReady, syncSheet } from "@/lib/sheet";
import { daily, runDue } from "@/lib/worker";

export const maxDuration = 300;

/** Vercel calls this once a day. It sends anything the Sheet missed, and the daily visit keeps a free database from being paused. */
export const GET = (request: Request) =>
  answer(request, async () => {
    const secret = process.env.CRON_SECRET;
    if (!secret || !same(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) throw new Problem(401, "Not allowed.");
    const reply = Response.json((await sheetReady()) ? await syncSheet() : { sent: 0 });
    after(async () => { await daily(); await runDue(120); });
    return reply;
  });
