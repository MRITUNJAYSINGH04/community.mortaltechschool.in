import { query } from "@/lib/db";
import { answer, Problem } from "@/lib/http";
import { same } from "@/lib/session";
import { sheetReady, syncSheet } from "@/lib/sheet";

export const maxDuration = 300;

/** Vercel calls this once a day. It sends anything the Sheet missed, and the daily visit keeps a free database from being paused. */
export const GET = (request: Request) =>
  answer(request, async () => {
    const secret = process.env.CRON_SECRET;
    if (!secret || !same(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) throw new Problem(401, "Not allowed.");
    await query("delete from rate_limits where resets_at < now()");
    await query("delete from login_codes where expires_at < now()");
    return Response.json(sheetReady() ? await syncSheet() : { sent: 0 });
  });
