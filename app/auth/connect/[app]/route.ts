/* Where Instagram, Google, LinkedIn and Microsoft send people back to after they allow something. */
import { cookies } from "next/headers";
import { appKeys, isApp } from "@/lib/apps";
import { backTo, CONNECT_COOKIE, connectCookie, fromOf, homeOf, isConnect, originOf } from "@/lib/connect";
import { allow } from "@/lib/db";
import { finishGoogle, finishMail, finishSheet, GoogleProblem } from "@/lib/google";
import { clientIp, Problem, sendToSheet } from "@/lib/http";
import { unseal } from "@/lib/seal";
import { OAUTH_COOKIE, oauthCookie, same } from "@/lib/session";
import { goOn } from "@/lib/signed-in";
import { signIn } from "@/lib/users";
import { finishOutlook, MailProblem } from "@/lib/mailbox";
import { finishConnect, SocialError, subscribe } from "@/lib/social-api";
import { saveAccount } from "@/lib/social";
import { queueEverything } from "@/lib/sheet";
import { log } from "@/lib/store";

export const maxDuration = 60;

/** Where a service sends the admin back to, with a code we swap for a key. */
export async function GET(request: Request, { params }: { params: Promise<{ app: string }> }) {
  const { app } = await params, asked = new URL(request.url).searchParams, jar = await cookies();
  if (app === "youtube") {
    const reply = (await signInWithGoogle(request, asked, jar)) ?? (await connectGoogle(request, asked, jar));
    if (reply) return reply;
  }
  const home = homeOf(app, fromOf(jar.get(CONNECT_COOKIE)?.value));
  const next = (query: Record<string, string>) => backPage(home, query);
  const cookie = jar.get(CONNECT_COOKIE)?.value, state = asked.get("state") ?? "", owner = app === "outlook" && isConnect("outlook-owner", cookie, state);
  const allowed = isApp(app) && (owner || isConnect(app, cookie, state));
  jar.set(CONNECT_COOKIE, "", { ...connectCookie, maxAge: 0 });
  if (!allowed) return next({ problem: "expired" });
  const code = asked.get("code");
  if (!code) return next({ problem: "declined" });
  try {
    const back = backTo(app, originOf(request));
    if (app === "outlook") {
      const address = await finishOutlook(code, back, owner);
      await log(`Connected the mailbox ${address}`, "", undefined, "");
      return next({ connected: address });
    }
    const keys = await appKeys(app);
    if (!keys) return next({ problem: "keys" });
    const accounts = await finishConnect(app, keys, back, code);
    for (const a of accounts) { await saveAccount(a); if (a.platform === "instagram") await subscribe(a.externalId, a.token); }
    const names = accounts.map((a) => a.name).join(", ").slice(0, 200);
    await log(`Connected ${names}`, app, undefined, "");
    return next({ connected: names });
  } catch (error) {
    if (!(error instanceof SocialError) && !(error instanceof MailProblem)) console.error("Connecting failed:", error);
    return next({ problem: error instanceof SocialError || error instanceof MailProblem ? error.message : "failed" });
  }
}

/** A page of our own in between, because the admin's cookie isn't sent on a visit that began on another site. */
function backPage(home: string, query: Record<string, string>) {
  const to = `${home}?${new URLSearchParams(query)}`.replaceAll("&", "&amp;");
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="refresh" content="0;url=${to}"><title>One moment</title><body style="background:#050507;color:#f4f6f5;font-family:system-ui;padding:3rem"><p>Taking you back. <a style="color:#00ff85" href="${to}">Continue</a></p>`, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

type Jar = Awaited<ReturnType<typeof cookies>>;

/** Google sign-in for students comes back to this same address. Null when that isn't what this visit is. */
async function signInWithGoogle(request: Request, asked: URLSearchParams, jar: Jar): Promise<Response | null> {
  const started = JSON.parse(unseal(jar.get(OAUTH_COOKIE)?.value) || "{}") as { provider?: string; verifier?: string; state?: string; next?: string };
  if (started.provider !== "google" || !started.verifier || !started.state || !same(started.state, asked.get("state") ?? "")) return null;
  const fail = (problem: string) => Response.redirect(new URL(`/login?problem=${problem}`, originOf(request)), 303);
  jar.set(OAUTH_COOKIE, "", { ...oauthCookie, maxAge: 0 });
  const code = asked.get("code");
  if (!code) return fail("cancelled");
  try {
    if (!(await allow(`oauth:${clientIp(request)}`, 30, 15))) return fail("busy");
    const profile = await finishGoogle(code, started.verifier, originOf(request));
    if (!profile) return fail("unverified");
    const user = await signIn(profile);
    sendToSheet();
    return goOn(started.next ?? "", !user.profession);
  } catch (error) {
    if (error instanceof Problem) return fail("closed");
    console.error("Google sign-in failed:", (error as Error).message);
    return fail("failed");
  }
}

/** The owner allowed the Sheet, or sending from Gmail. */
async function connectGoogle(request: Request, asked: URLSearchParams, jar: Jar): Promise<Response | null> {
  const cookie = jar.get(CONNECT_COOKIE)?.value, state = asked.get("state") ?? "", mail = isConnect("gmail", cookie, state), own = isConnect("own-sheet", cookie, state);
  if (!mail && !own && !isConnect("sheets", cookie, state)) return null;
  jar.set(CONNECT_COOKIE, "", { ...connectCookie, maxAge: 0 });
  const code = asked.get("code");
  if (!code) return backPage("/admin/settings", { google: "declined" });
  try {
    if (mail) await log(`Site email now goes out from ${await finishMail(code, originOf(request))}`, "", undefined, "");
    else {
      await finishSheet(code, originOf(request), own ? (asked.get("picked_file_ids") ?? "").split(",")[0] : undefined);
      await queueEverything();
      sendToSheet();
      await log("Connected Google Sheets", "", undefined, "");
    }
    return backPage("/admin/settings", { google: mail ? "mail" : "connected" });
  } catch (error) {
    if (!(error instanceof GoogleProblem)) console.error("Connecting Google failed:", error);
    return backPage("/admin/settings", { google: error instanceof GoogleProblem ? error.message : "failed" });
  }
}
