/* Keeps addresses from the first version of the site working. */
"use client";

import { useEffect } from "react";

/** Links shared from the old site look like /#course-bootcamp or /#vault-osint900. Send them to the new pages. */
export function OldLinks() {
  useEffect(() => {
    const slug = location.hash.match(/^#(?:course|vault)-([a-z0-9]+)$/)?.[1];
    if (slug) location.replace(`/courses/${slug}`);
  }, []);
  return null;
}
