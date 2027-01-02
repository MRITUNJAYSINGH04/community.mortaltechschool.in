/* Tells search engines which pages to leave out. Meta also looks here before it fetches a picture for a post. */
import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: ["/", "/api/media/"], disallow: ["/api/", "/learn/", "/dashboard"] }, sitemap: `${SITE}/sitemap.xml` };
}
