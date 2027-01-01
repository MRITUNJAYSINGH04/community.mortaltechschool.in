/* A link in the header. */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** A link in the header that shows when you're in that part of the site. */
export function NavLink({ href, children }: { href: string; children: string }) {
  const path = usePathname(), here = path === href || path.startsWith(`${href}/`);
  return <Link href={href} aria-current={here ? "page" : undefined} className={`relative flex min-h-11 items-center text-[0.95rem] font-medium transition-colors after:absolute after:inset-x-0 after:bottom-1 after:h-0.5 after:origin-left after:bg-signal after:transition-transform hover:text-ink hover:after:scale-x-100 ${here ? "text-ink" : "text-muted after:scale-x-0"}`}>{children}</Link>;
}
