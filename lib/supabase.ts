/* Sign-in with Google or GitHub through Supabase. */
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { googleLogin } from "./google.ts";
import type { Profile, Provider } from "./users.ts";

/**
 * Google and GitHub sign-in, through Supabase Auth. Supabase only confirms who someone is.
 * We then start our own session, so people who are signed in stay signed in if a free Supabase project is paused.
 */
const url = () => (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const key = () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";
export const PROVIDERS = { google: "Google", github: "GitHub" } as const satisfies Record<string, Provider>;
export type ProviderId = keyof typeof PROVIDERS;
export const supabaseReady = () => Boolean(url() && key());

/** Asks Supabase which buttons will work, so a visitor never sees one that leads to an error. */
export async function getProviders(): Promise<ProviderId[]> {
  const own: ProviderId[] = (await googleLogin().catch(() => false)) ? ["google"] : [];
  return [...new Set([...own, ...(await fromSupabase())])];
}

async function fromSupabase(): Promise<ProviderId[]> {
  if (!supabaseReady()) return [];
  try {
    const reply = await fetch(`${url()}/auth/v1/settings`, { headers: { apikey: key() }, next: { revalidate: 300 }, signal: AbortSignal.timeout(3000) });
    const { external } = (await reply.json()) as { external?: Record<string, boolean> };
    return (Object.keys(PROVIDERS) as ProviderId[]).filter((id) => external?.[id]);
  } catch {
    return [];
  }
}

export function startLink(provider: ProviderId, returnTo: string): { href: string; verifier: string } {
  const verifier = randomBytes(48).toString("base64url");
  const query = new URLSearchParams({ provider, redirect_to: returnTo, code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "s256" });
  if (provider === "google") query.set("prompt", "select_account");
  return { href: `${url()}/auth/v1/authorize?${query}`, verifier };
}

type Identity = { provider: string; identity_data?: { email?: string; email_verified?: boolean; full_name?: string; name?: string; avatar_url?: string; picture?: string } };

/** Trusts an email only if Google or GitHub itself says it is verified. An email typed into Supabase by hand is not enough. */
export async function finish(code: string, verifier: string, provider: ProviderId): Promise<Profile | null> {
  const reply = await fetch(`${url()}/auth/v1/token?grant_type=pkce`, {
    method: "POST",
    headers: { apikey: key(), "Content-Type": "application/json" },
    body: JSON.stringify({ auth_code: code, code_verifier: verifier }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!reply.ok) return null;
  const { user } = (await reply.json()) as { user?: { email?: string; identities?: Identity[] } };
  const email = user?.email?.trim().toLowerCase();
  const about = user?.identities?.find((i) => i.provider === provider)?.identity_data;
  if (!email || about?.email?.trim().toLowerCase() !== email || about.email_verified !== true) return null;
  return { email, provider: PROVIDERS[provider], name: about.full_name ?? about.name ?? "", avatar: about.avatar_url ?? about.picture ?? "" };
}
