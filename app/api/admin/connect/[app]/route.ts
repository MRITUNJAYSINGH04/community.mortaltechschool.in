import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { appKeys, isApp } from "@/lib/apps";
import { currentAdmin, mayOpen } from "@/lib/admin";
import { backTo, CONNECT_COOKIE, connectCookie, originOf, startConnect } from "@/lib/connect";
import { outlookLink } from "@/lib/mailbox";
import { authorizeUrl } from "@/lib/social-api";

/** Sends the admin to the service's own sign-in page. We never see that password. */
export async function GET(request: Request, { params }: { params: Promise<{ app: string }> }) {
  const { app } = await params, section = app === "outlook" ? "inbox" : "social", home = app === "outlook" ? "/admin/inbox" : "/admin/social/accounts";
  if (!isApp(app) || !mayOpen(await currentAdmin(), section)) redirect("/admin");
  // Another site could link here. Only go on if the click came from our own panel.
  if (request.headers.get("sec-fetch-site") === "cross-site") redirect(home);
  const keys = await appKeys(app);
  if (!keys) redirect(`${home}?problem=keys`);
  const { state, cookie } = startConnect(app), back = backTo(app, originOf(request));
  (await cookies()).set(CONNECT_COOKIE, cookie, connectCookie);
  redirect(app === "outlook" ? outlookLink(keys.id, back, state) : authorizeUrl(app, keys, back, state));
}
