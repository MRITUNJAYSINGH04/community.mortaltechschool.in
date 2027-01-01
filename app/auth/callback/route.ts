import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { allow } from "@/lib/db";
import { clientIp, Problem, sendToSheet } from "@/lib/http";
import { unseal } from "@/lib/seal";
import { OAUTH_COOKIE, oauthCookie } from "@/lib/session";
import { goOn } from "@/lib/signed-in";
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
    const user = await signIn(profile);
    sendToSheet();
    return goOn(next, !user.profession);
  } catch (error) {
    if (error instanceof Problem) return fail("closed");
    console.error("Sign-in failed:", (error as Error).message);
    return fail("failed");
  }
}
