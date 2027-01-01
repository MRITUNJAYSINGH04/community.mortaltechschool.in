/* The site's own words and look, as visitors see them, or as an admin previews them. */
import "server-only";
import { unstable_cache } from "next/cache";
import { cookies } from "next/headers";
import { cache } from "react";
import { ADMIN_COOKIE, isAdminToken } from "./session.ts";
import { complete, type SiteContent } from "./site-content.ts";
import { readContent } from "./site-input.ts";
import { getDraft, getPublished } from "./site-store.ts";

export const CONTENT_TAG = "site-content";
/** Set while an admin looks at changes they haven't published. It does nothing without the admin's own session. */
export const PREVIEW_COOKIE = "mts_preview";

const published = unstable_cache(getPublished, ["site-content-v1"], { tags: [CONTENT_TAG], revalidate: 3600 });

export const isPreview = cache(async () => {
  const jar = await cookies();
  return jar.get(PREVIEW_COOKIE)?.value === "1" && (await isAdminToken(jar.get(ADMIN_COOKIE)?.value));
});

/** What the public pages say and look like. Falls back to the site's usual words if nothing is published or the database can't be reached. */
export const getContent = cache(async (): Promise<SiteContent> => {
  await cookies(); // outside the try, because this is how Next.js learns that the page depends on who is asking
  try {
    const saved = ((await isPreview()) ? await getDraft() : null) ?? (await published());
    return (saved && readContent(saved)) || complete(null);
  } catch (error) {
    console.error("The site's appearance could not be loaded:", (error as Error).message);
    return complete(null);
  }
});
