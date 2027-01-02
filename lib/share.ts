/* What WhatsApp, LinkedIn and others show when someone shares a page. */
import type { Metadata } from "next";
import { SITE } from "./site-url.ts";

/** Every page that says something of its own needs its own address and picture here, because this replaces the site's usual ones. */
export const shareCard = (title: string, text: string | undefined, path: string, picture?: string | null): Metadata["openGraph"] =>
  ({ type: "website", siteName: "Mortal Tech School", title, description: text || undefined, url: `${SITE}${path}`, images: [picture ? new URL(picture, SITE).href : `${SITE}/opengraph-image`] });
