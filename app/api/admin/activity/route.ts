/* The newest things people did, for the dashboard's live list. */
import { listActivity } from "@/lib/events";
import { answer, requireAdmin } from "@/lib/http";

export const GET = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("people");
    return Response.json(await listActivity(), { headers: { "Cache-Control": "no-store" } });
  });
