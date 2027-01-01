import { z } from "zod";
import { answer, read, requireAdmin } from "@/lib/http";
import { InvitesShape, LinkPageShape, saveInvites, saveLinkPage } from "@/lib/link-page";
import { log } from "@/lib/store";

/** Saves the page for social media bios. */
export const PUT = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    await saveLinkPage(await read(request, LinkPageShape));
    await log("Changed the link page", "");
    return Response.json({ ok: true });
  });

/** Saves the list of WhatsApp and Telegram groups. */
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("people");
    await saveInvites((await read(request, z.object({ invites: InvitesShape }))).invites);
    await log("Changed the WhatsApp and Telegram groups", "");
    return Response.json({ ok: true });
  });
