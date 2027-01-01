/* The site's own address. */
import "server-only";

/** Where this site lives, for links in emails, certificates and QR codes. Vercel tells us the project's main domain, so the same code is right on any of them. */
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) || "https://www.mortaltechschool.in").replace(/\/$/, "");
export const HOST = new URL(SITE).host.replace(/^www\./, "");
