/* Notes that a product page was opened. */
"use client";

import { useEffect } from "react";
import { send } from "@/lib/send";

/** Tells the server a course page was opened. Browsers that ask not to be tracked are left alone. */
export function TrackView({ slug }: { slug: string }) {
  useEffect(() => {
    if (navigator.doNotTrack === "1" || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
    const timer = setTimeout(() => void send("/api/track", { slug }), 1500); // a page left at once doesn't count
    return () => clearTimeout(timer);
  }, [slug]);
  return null;
}
