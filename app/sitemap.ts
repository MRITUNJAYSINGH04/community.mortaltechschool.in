import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getCatalog } from "@/lib/region";
import { SITE } from "@/lib/site-url";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  return ["", "/courses", "/community", "/policies", ...(await getCatalog()).map((p) => `/courses/${p.slug}`)].map((path) => ({ url: SITE + path }));
}
