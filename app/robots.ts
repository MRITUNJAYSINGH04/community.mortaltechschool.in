/* Tells search engines which pages to leave out. */
import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/learn/", "/dashboard"] }, sitemap: `${SITE}/sitemap.xml` };
}
