/* Which admin is making a change, for the log. */
import "server-only";
import { ADMIN_COOKIE, readAdminToken } from "./session.ts";

/** The admin this request belongs to, for the activity log. Empty outside a request, such as in a scheduled job. */
export async function who(): Promise<string> {
  try { const { cookies } = await import("next/headers.js"); return (await readAdminToken((await cookies()).get(ADMIN_COOKIE)?.value))?.email ?? ""; } catch { return ""; }
}
