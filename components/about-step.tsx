/* The same question, in a box on another page. */
"use client";

import { useRouter } from "next/navigation";
import { AboutForm } from "./about-form";

/** The same question as a page of its own, or inside My learning. Without `to`, it stays on the page it is on. */
export function AboutStep({ to }: { to?: string }) {
  const router = useRouter();
  return <AboutForm onDone={() => (to ? location.assign(to) : router.refresh())} />;
}
