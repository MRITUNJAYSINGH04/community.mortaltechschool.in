/**
 * The database address. DATABASE_URL wins; POSTGRES_URL is the name Vercel's Supabase connection fills in by itself.
 * `sslmode=require` means "encrypt", but this driver reads it as "and check the certificate", which Supabase's own certificate fails.
 * It is dropped here, and lib/db.ts always encrypts, checking the certificate too when DATABASE_CA is set.
 */
export function databaseUrl(env: Record<string, string | undefined> = process.env): string | undefined {
  const given = env.DATABASE_URL || env.POSTGRES_URL;
  if (!given) return undefined;
  const [address, query] = given.split("?");
  const kept = (query ?? "").split("&").filter((part) => part && !/^(sslmode=(require|prefer)|supa=.*|pgbouncer=.*)$/.test(part));
  return kept.length ? `${address}?${kept.join("&")}` : address;
}
