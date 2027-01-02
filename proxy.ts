/* Runs before every page: guards /admin, sets the security policy, and handles students' own addresses. */
import { NextResponse, type NextRequest } from "next/server";
import { ownAddress } from "./lib/certificate-path.ts";
import { ADMIN_COOKIE, isAdminToken } from "./lib/session.ts";

/**
 * Only scripts carrying this page's one-time code may run, so text that sneaks into a page can't act as code.
 * Razorpay, YouTube and Vimeo are loaded by our own scripts, which 'strict-dynamic' allows. Styles stay open because the page sets positions and colours inline.
 */
function policy(nonce: string, admin: boolean) {
  const dev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:", // course covers can be on any host
    "font-src 'self'",
    `media-src 'self' https:${admin ? " blob:" : ""}`, // an admin previewing an MP4 link; students get it through our own address
    `connect-src 'self' https://ipapi.co https://ipwho.is https://api.razorpay.com https://checkout.razorpay.com https://lumberjack.razorpay.com https://vimeo.com${admin ? " https://*.supabase.co https://www.googleapis.com" : ""}`,
    `frame-src ${admin ? "'self' " : ""}https://www.youtube-nocookie.com https://player.vimeo.com https://drive.google.com https://api.razorpay.com https://checkout.razorpay.com`,
    "form-action 'self' https://www.mortaltechschool.in https://api.razorpay.com",
    "base-uri 'self'",
    "object-src 'none'",
    `frame-ancestors ${admin ? "'self'" : "'none'"}`, // the admin panel previews the site in a frame
  ].join("; ");
}

/** Somebody's own address, such as asha-rao.mortaltechschool.in. Any name reaches us once the domain sends them all here. */
const OWN_ADDRESS = /^([a-z0-9-]+)\.(mortaltechschool\.in|localhost)(:\d+)?$/;

/** The first gate for everything under /admin. Every page and API handler behind it checks again for itself. */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/"), admin = await isAdminToken(request.cookies.get(ADMIN_COOKIE)?.value);
  if (/^\/(api\/)?admin(\/|$)/.test(pathname) && !/^\/(api\/)?admin\/login$/.test(pathname) && !admin)
    return isApi ? NextResponse.json({ message: "Sign in to the admin panel again." }, { status: 401 }) : NextResponse.redirect(new URL("/admin/login", request.url));
  if (isApi) return NextResponse.next();
  // The community used to have its own address. It is a page of the main site now.
  if (pathname === "/" && request.headers.get("host")?.startsWith("community.mortaltechschool.")) return NextResponse.redirect("https://www.mortaltechschool.in/community");

  const csp = policy(btoa(crypto.randomUUID()), admin);
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", csp); // Next.js reads the code from here and adds it to its own scripts
  const label = request.headers.get("host")?.toLowerCase().match(OWN_ADDRESS)?.[1];
  const own = label && label !== "www" ? ownAddress(label, pathname) : "pass";
  if (own === "main") {
    // Set piece by piece, so an address that starts with two slashes can't send anyone to another site.
    const to = new URL("https://www.mortaltechschool.in");
    to.pathname = pathname;
    to.search = request.nextUrl.search;
    return NextResponse.redirect(to);
  }
  const response = own === "pass" ? NextResponse.next({ request: { headers } }) : NextResponse.rewrite(new URL(own.show, request.url), { request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = { matcher: ["/((?!api/|_next/static|_next/image|icon\\.svg$|robots\\.txt$|sitemap\\.xml$|opengraph-image).*)", "/api/admin/:path*"] };
