/* Saves how much each part of the world pays. */
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { query } from "@/lib/db";
import { answer, read, requireAdmin } from "@/lib/http";
import { ZONES, type ZoneId } from "@/lib/pricing";
import { refreshCatalog } from "@/lib/refresh";
import { ZONES_TAG } from "@/lib/region";
import { saveSetting } from "@/lib/settings";
import { log } from "@/lib/store";

const times = z.number("Enter a number for every region.").min(0.2, "A region can go down to 0.2.").max(20, "A region can go up to 20.");
const Zones = z.object(Object.fromEntries((Object.keys(ZONES) as ZoneId[]).map((id) => [id, times])) as Record<ZoneId, typeof times>);

export const PUT = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("sales");
    await saveSetting("zones", await read(request, Zones));
    revalidateTag(ZONES_TAG, { expire: 0 });
    await log("Changed the prices for each region", "");
    return Response.json({ ok: true });
  });

/** Turns automatic prices on for everything at once. */
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("sales");
    const rows = await query("update products set auto_price = true, sale_usd = null, updated_at = now() where not auto_price returning id");
    refreshCatalog();
    await log("Turned on automatic prices for every product", `${rows.length}`);
    return Response.json({ changed: rows.length });
  });
