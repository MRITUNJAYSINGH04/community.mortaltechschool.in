/* The list of pages for search engines. */
import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getCatalog } from "@/lib/region";
import { SITE } from "@/lib/site-url";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const products = await getCatalog();
  return ["", "/courses", ...(products.some((p) => p.kind !== "course") ? ["/products"] : []), "/community", "/verify", "/policies", ...products.map((p) => `/courses/${p.slug}`)].map((path) => ({ url: SITE + path }));
}
