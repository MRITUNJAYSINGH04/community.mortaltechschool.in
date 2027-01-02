import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { appKeys, isApp } from "@/lib/apps";
import { currentAdmin, mayOpen } from "@/lib/admin";
import { backTo, CONNECT_COOKIE, connectCookie, homeOf, originOf, startConnect } from "@/lib/connect";
import { outlookLink } from "@/lib/mailbox";
import { authorizeUrl } from "@/lib/social-api";

/** Sends the admin to the service's own sign-in page. We never see that password. */
export async function GET(request: Request, { params }: { params: Promise<{ app: string }> }) {
  const { app } = await params, from = new URL(request.url).searchParams.get("from") ?? "", section = app === "outlook" ? "inbox" : "social", home = homeOf(app, from);
  const admin = await currentAdmin();
  if (!isApp(app) || !mayOpen(admin, section)) redirect("/admin");
  // Another site could link here. Only go on if the click came from our own panel.
  if (request.headers.get("sec-fetch-site") === "cross-site") redirect(home);
  const keys = await appKeys(app);
  if (!keys) redirect(`${home}?problem=keys&app=${app}`);
  const { state, cookie } = startConnect(app === "outlook" && admin?.owner ? "outlook-owner" : app, from), back = backTo(app, originOf(request));
  (await cookies()).set(CONNECT_COOKIE, cookie, connectCookie);
  redirect(app === "outlook" ? outlookLink(keys.id, back, state) : authorizeUrl(app, keys, back, state));
}
