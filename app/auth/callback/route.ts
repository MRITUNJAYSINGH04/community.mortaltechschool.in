import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { allow } from "@/lib/db";
import { clientIp, Problem, sendToSheet } from "@/lib/http";
import { ADMIN_HOME, HOME, safeNext } from "@/lib/next-page";
import { unseal } from "@/lib/seal";
import { OAUTH_COOKIE, oauthCookie } from "@/lib/session";
import { finish, type ProviderId } from "@/lib/supabase";
import { signIn } from "@/lib/users";

/** Where Google and GitHub sign-in comes back to. */
export async function GET(request: NextRequest) {
  const fail = (problem: string) => NextResponse.redirect(new URL(`/login?problem=${problem}`, request.url));
  const jar = await cookies();
  const started = unseal(jar.get(OAUTH_COOKIE)?.value);
  jar.set(OAUTH_COOKIE, "", { ...oauthCookie, maxAge: 0 });
  const code = request.nextUrl.searchParams.get("code");
  if (!code || !started) return fail("cancelled");
  try {
    if (!(await allow(`oauth:${clientIp(request)}`, 30, 15))) return fail("busy");
    const { provider, verifier, next } = JSON.parse(started) as { provider: ProviderId; verifier: string; next: string };
    const profile = await finish(code, verifier, provider);
    if (!profile) return fail("unverified");
    const { admin } = await signIn(profile);
    sendToSheet();
    const to = admin && next === HOME ? ADMIN_HOME : safeNext(next);
    // A plain redirect would still count as coming from Google, and the browser would hold back the admin cookie. A page of our own doesn't.
    return new Response(`<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${to}"><title>Signing in</title><body style="background:#050507;color:#f4f6f5;font:16px system-ui;padding:3rem"><a style="color:#00ff85" href="${to}">Continue</a>`, {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof Problem) return fail("closed");
    console.error("Sign-in failed:", (error as Error).message);
    return fail("failed");
  }
}
