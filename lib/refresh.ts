import "server-only";
import { revalidateTag } from "next/cache";
import { CATALOG_TAG } from "./region.ts";

/** Makes an admin change show on the public site straight away. */
export const refreshCatalog = () => revalidateTag(CATALOG_TAG, { expire: 0 });
