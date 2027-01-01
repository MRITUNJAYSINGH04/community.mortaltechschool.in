/* Connects the owner's Google account for the Sheet and for sending mail, and switches Google sign-in on or off. */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentAdmin, mayOpen } from "@/lib/admin";
import { CONNECT_COOKIE, connectCookie, originOf, startConnect } from "@/lib/connect";
import { forgetMail, forgetSheet, GoogleProblem, mailFrom, mailLink, makeSheet, ownSheetLink, sendGmail, setGoogleLogin, sheetId, sheetLink } from "@/lib/google";
import { answer, Problem, read, requireAdmin } from "@/lib/http";
import { queueEverything } from "@/lib/sheet";
import { SUPPORT } from "@/lib/mail";
import { log } from "@/lib/store";

export const maxDuration = 300;

/** Sends the owner to Google, to allow this site to keep a Sheet there, with ?sheet=<link> to use a Sheet they already have, or with ?for=mail to send email from their Gmail. */
export async function GET(request: Request) {
  if (!mayOpen(await currentAdmin(), "owner")) redirect("/admin");
  if (request.headers.get("sec-fetch-site") === "cross-site") redirect("/admin/settings");
  const asked = new URL(request.url).searchParams, mail = asked.get("for") === "mail", link = asked.get("sheet"), own = sheetId(link ?? "");
  if (link !== null && !own) redirect(`/admin/settings?google=${encodeURIComponent("That isn't a Google Sheet link. Open the Sheet and copy its whole address.")}`);
  const { state, cookie } = startConnect(mail ? "gmail" : own ? "own-sheet" : "sheets"), origin = originOf(request);
  const href = mail ? await mailLink(origin, state, SUPPORT) : own ? await ownSheetLink(origin, state, own) : await sheetLink(origin, state);
  if (!href) redirect("/admin/settings?google=keys");
  (await cookies()).set(CONNECT_COOKIE, cookie, connectCookie);
  redirect(href);
}

/** Makes a new Sheet and copies everything in, or sends a test email to the connected address. */
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("owner");
    const { test } = await read(request, z.object({ test: z.boolean().optional() }));
    try {
      if (test) {
        const address = await mailFrom();
        if (!address || !(await sendGmail(address, "Your site can send email", "This is a test from your Mortal Tech School admin panel. Password resets, sign-in codes and receipts now go out from this address."))) throw new Problem(409, "Connect Gmail first.");
        return Response.json({ ok: true });
      }
      const title = await makeSheet();
      await queueEverything();
      await log("Made a new Google Sheet", title);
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

/** Stops copying to the Sheet, which stays as it is, or with ?for=mail stops sending from Gmail. */
export const DELETE = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("owner");
    const mail = new URL(request.url).searchParams.get("for") === "mail";
    await (mail ? forgetMail() : forgetSheet());
    await log(mail ? "Disconnected Gmail" : "Disconnected the Google Sheet", "");
    return Response.json({ ok: true });
  });
