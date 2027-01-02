/* The newest things people did, for the dashboard's live list. */
import { mayOpen } from "@/lib/admin";
import { listActivity } from "@/lib/events";
import { answer, requireAdmin } from "@/lib/http";

export const GET = (request: Request) =>
  answer(request, async () => {
    const admin = await requireAdmin("people");
    return Response.json(await listActivity(mayOpen(admin, "sales")), { headers: { "Cache-Control": "no-store" } });
  });
