import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentAdmin, mayOpen } from "@/lib/admin";
import { CONNECT_COOKIE, connectCookie, originOf, startConnect } from "@/lib/connect";
import { chooseSheet, forgetSheet, GoogleProblem, setGoogleLogin, sheetLink } from "@/lib/google";
import { answer, Problem, read, requireAdmin } from "@/lib/http";
import { queueEverything } from "@/lib/sheet";
import { log } from "@/lib/store";

export const maxDuration = 300;

/** Sends the owner to Google, to allow this site to write in their Sheets. */
export async function GET(request: Request) {
  if (!mayOpen(await currentAdmin(), "owner")) redirect("/admin");
  if (request.headers.get("sec-fetch-site") === "cross-site") redirect("/admin/settings");
  const { state, cookie } = startConnect("sheets"), href = await sheetLink(originOf(request), state);
  if (!href) redirect("/admin/settings?google=keys");
  (await cookies()).set(CONNECT_COOKIE, cookie, connectCookie);
  redirect(href);
}

/** Chooses the Sheet by its link, or makes a new one when the link is empty. Everything is copied in once. */
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("owner");
    const { link } = await read(request, z.object({ link: z.string().trim().max(500) }));
    try {
      const title = await chooseSheet(link);
      await queueEverything();
      await log("Chose the Google Sheet", title);
      return Response.json({ title });
    } catch (error) {
      if (error instanceof GoogleProblem) throw new Problem(409, error.message);
      throw error;
    }
  });

export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("owner");
    const { login } = await read(request, z.object({ login: z.boolean() }));
    await setGoogleLogin(login);
    await log(`Turned Google sign-in ${login ? "on" : "off"}`, "");
    return Response.json({ ok: true });
  });

/** Stops copying. The Sheet itself stays as it is. */
export const DELETE = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("owner");
    await forgetSheet();
    await log("Disconnected the Google Sheet", "");
    return Response.json({ ok: true });
  });
