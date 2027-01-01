/* Tells /api/track which page was opened and where the visitor came from. */
"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { send } from "@/lib/send";
import { findSource } from "@/lib/source";

/** Counts page visits for the admin's dashboard, without cookies. Browsers that ask not to be tracked are left alone. */
export function Traffic() {
  const path = usePathname();
  useEffect(() => {
    if (navigator.doNotTrack === "1" || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
    const source = findSource();
    const timer = setTimeout(() => void send("/api/track", { path, source }), 1200); // a page left at once doesn't count
    return () => clearTimeout(timer);
  }, [path]);
  return null;
}
