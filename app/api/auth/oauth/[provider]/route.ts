import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { originOf } from "@/lib/connect";
import { googleLogin, startGoogle } from "@/lib/google";
import { safeNext } from "@/lib/next-page";
import { seal } from "@/lib/seal";
import { OAUTH_COOKIE, oauthCookie } from "@/lib/session";
import { PROVIDERS, startLink, supabaseReady, type ProviderId } from "@/lib/supabase";

/** Sends the visitor to Google or GitHub. The cookie ties the answer to this browser, so nobody can slip in someone else's sign-in. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  // Google comes straight to us when the owner has switched it on. Otherwise it goes through Supabase, like GitHub.
  const own = await (async () => (provider === "google" && (await googleLogin()) ? startGoogle(originOf(request)) : null))().catch((error: Error) => { console.error("Google sign-in couldn't start:", error.message); return null; });
  if (own) {
    (await cookies()).set(OAUTH_COOKIE, seal(JSON.stringify({ provider, verifier: own.verifier, state: own.state, next })), oauthCookie);
    return NextResponse.redirect(own.href, { headers: { "Cache-Control": "no-store" } });
  }
  if (!Object.hasOwn(PROVIDERS, provider) || !supabaseReady()) return NextResponse.redirect(new URL("/login?problem=provider", request.url));
  const { href, verifier } = startLink(provider as ProviderId, `${request.nextUrl.origin}/auth/callback`);
  (await cookies()).set(OAUTH_COOKIE, seal(JSON.stringify({ provider, verifier, next })), oauthCookie);
  return NextResponse.redirect(href, { headers: { "Cache-Control": "no-store" } });
}
