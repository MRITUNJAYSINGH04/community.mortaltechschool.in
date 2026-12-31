import { hkdfSync } from "node:crypto";

/**
 * The secret that signs logins and seals links. JWT_SECRET wins.
 * Without it, one is made from the secret Vercel's Supabase connection already keeps on the server, for this use only, so the site works with nothing to copy.
 * Switching from one to the other signs everyone out, and the Sheet then needs "Send everything again" in the admin panel.
 */
export function appSecret(env: Record<string, string | undefined> = process.env): string {
  if ((env.JWT_SECRET ?? "").length >= 32) return env.JWT_SECRET!;
  if (env.JWT_SECRET) return ""; // set but too short: a mistake to report, not to hide
  const given = env.SUPABASE_JWT_SECRET ?? "";
  return given.length >= 32 ? Buffer.from(hkdfSync("sha256", given, "mortal-tech-school", "app-secret", 32)).toString("base64url") : "";
}
