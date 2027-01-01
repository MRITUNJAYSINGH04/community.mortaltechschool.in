/* Moves a product up or down in the list. */
import { z } from "zod";
import { answer, read, requireAdmin } from "@/lib/http";
import { refreshCatalog } from "@/lib/refresh";
import { reorder } from "@/lib/store";

export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("courses");
    await reorder((await read(request, z.object({ ids: z.array(z.uuid()).max(500) }))).ids);
    refreshCatalog();
    return Response.json({ ok: true });
  });
