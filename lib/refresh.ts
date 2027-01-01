/* Clears saved pages, so a change shows at once. */
import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { CONTENT_TAG } from "./content.ts";
import { CATALOG_TAG } from "./region.ts";

/** Makes an admin change show on the public site straight away. */
export const refreshCatalog = () => revalidateTag(CATALOG_TAG, { expire: 0 });

/** The same for the site's words, colours and pictures, which every page uses. */
export function refreshContent() {
  revalidateTag(CONTENT_TAG, { expire: 0 });
  revalidatePath("/", "layout");
}
