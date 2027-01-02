/* Tells search engines which pages to leave out. Meta also looks here before it fetches a picture for a post, and WhatsApp before it shows a cover. */
import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: ["/", "/api/media/", "/api/images/"], disallow: ["/api/", "/learn/", "/dashboard"] }, sitemap: `${SITE}/sitemap.xml` };
}
