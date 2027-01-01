/* The last step after signing in with Google or GitHub. */
import "server-only";
import { safeNext } from "./next-page.ts";

/** The page after signing in with Google or GitHub. A plain redirect would still count as coming from them, and the browser would hold back the admin cookie. A page of our own doesn't. */
export function goOn(next: string, ask: boolean): Response {
  const page = safeNext(next), to = ask && !page.includes("enrol=1") ? `/welcome?next=${encodeURIComponent(page)}` : page;
  return new Response(`<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${to}"><title>Signing in</title><body style="background:#050507;color:#f4f6f5;font:16px system-ui;padding:3rem"><a style="color:#00ff85" href="${to}">Continue</a>`, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
