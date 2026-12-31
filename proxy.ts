import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, isAdminToken } from "./lib/session.ts";

/**
 * Only scripts carrying this page's one-time code may run, so text that sneaks into a page can't act as code.
 * Razorpay, YouTube and Vimeo are loaded by our own scripts, which 'strict-dynamic' allows. Styles stay open because the page sets positions and colours inline.
 */
function policy(nonce: string) {
  const dev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:", // course covers can be on any host
    "font-src 'self'",
    "media-src 'self' https:", // an admin previewing an MP4 link; students get it through our own address
    "connect-src 'self' https://ipapi.co https://ipwho.is https://api.razorpay.com https://checkout.razorpay.com https://lumberjack.razorpay.com https://vimeo.com",
    "frame-src https://www.youtube-nocookie.com https://player.vimeo.com https://drive.google.com https://api.razorpay.com https://checkout.razorpay.com",
    "form-action 'self' https://api.razorpay.com",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/** The first gate for everything under /admin. Every page and API handler behind it checks again for itself. */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");
  if (/^\/(api\/)?admin(\/|$)/.test(pathname) && !/^\/(api\/)?admin\/login$/.test(pathname) && !(await isAdminToken(request.cookies.get(ADMIN_COOKIE)?.value)))
    return isApi ? NextResponse.json({ message: "Sign in to the admin panel again." }, { status: 401 }) : NextResponse.redirect(new URL("/admin/login", request.url));
  if (isApi) return NextResponse.next();
  // community.mortaltechschool.in keeps opening the joining form it always has.
  if (pathname === "/" && request.headers.get("host")?.startsWith("community.mortaltechschool.")) return NextResponse.rewrite(new URL("/community.html", request.url));

  const csp = policy(btoa(crypto.randomUUID()));
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", csp); // Next.js reads the code from here and adds it to its own scripts
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = { matcher: ["/((?!api/|community|_next/static|_next/image|icon.svg|robots.txt|sitemap.xml|opengraph-image).*)", "/api/admin/:path*"] };
