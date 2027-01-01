import { z } from "zod";
import { allow, query } from "@/lib/db";
import { record } from "@/lib/events";
import { answer, clientIp, getViewer, read } from "@/lib/http";
import { getRegion, getSellable } from "@/lib/region";
import { hasAccount, keyedHash } from "@/lib/session";

const Body = z.union([z.object({ slug: z.string().max(80) }), z.object({ path: z.string().max(200).regex(/^\/[\w/.-]*$/), source: z.string().max(60).regex(/^[\w.:-]+$/) })]);
const DAY = "(now() at time zone 'Asia/Kolkata')::date";

/** Counts visits. The browser sends only an address or a product's name; everything else comes from our own side. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const body = await read(request, Body), ip = clientIp(request);
    const done = Response.json({ ok: true });
    if ("slug" in body) {
      const product = await getSellable(body.slug), viewer = await getViewer().catch(() => null);
      if (product && (await allow(`view:${ip}:${body.slug}`, 1, 30)) && (await allow(`views:${ip}`, 60, 60)))
        await record("COURSE_VIEW", { email: hasAccount(viewer) ? viewer.email : "", id: product.id, title: product.title });
      return done;
    }
    const agent = request.headers.get("user-agent") ?? "";
    if (/bot|crawl|spider|preview|headless/i.test(agent) || !(await allow(`visit:${ip}`, 200, 60))) return done;
    const day = new Date().toISOString().slice(0, 10), { country } = await getRegion();
    // A visitor is only a scrambled mark that changes every day, so nobody can be followed from one day to the next.
    await query(
      `with v as (insert into visitors (day, hash) values (${DAY}, $4) on conflict do nothing)
       insert into traffic as t (day, path, source, country, views) values (${DAY}, $1, $2, $3, 1) on conflict (day, path, source, country) do update set views = t.views + 1`,
      [body.path, body.source, country ?? "", keyedHash(`visit:${day}:${ip}:${agent}`).slice(0, 24)]);
    return done;
  });
