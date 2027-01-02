/* The links behind the buttons in auto DMs. Counts the tap, then sends the person on. */
import { countClick } from "@/lib/auto-dm";
import { allow } from "@/lib/db";
import { clientIp } from "@/lib/http";
import { SITE } from "@/lib/site-url";

/** Programs that open a link to draw its preview, or to check it. They aren't people. */
const PROGRAMS = /bot|crawl|spider|facebookexternalhit|facebookcatalog|meta-external|whatsapp|preview|curl|python|headless/i;

/** A button in an auto DM. It counts the tap and goes to the link the admin chose, and nowhere else. */
export async function GET(request: Request, { params }: { params: Promise<{ code: string; button: string }> }) {
  const { code, button } = await params;
  const url = /^[0-9a-f]{12}$/.test(code) && /^(\d|1[0-7])$/.test(button) ? await countClick(code, Number(button), !PROGRAMS.test(request.headers.get("user-agent") ?? "") && (await allow(`go:${clientIp(request)}:${code}:${button}`, 5, 60))) : null;
  return new Response(null, { status: 302, headers: { Location: url ?? SITE, "Cache-Control": "no-store", "Referrer-Policy": "strict-origin-when-cross-origin", "X-Robots-Tag": "noindex" } });
}
