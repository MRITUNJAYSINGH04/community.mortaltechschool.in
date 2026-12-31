"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [["/admin", "Products"], ["/admin/orders", "Orders"], ["/admin/students", "Students"], ["/admin/signups", "Sign-ups"], ["/admin/settings", "Settings check"]] as const;

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="flex gap-1 max-lg:overflow-x-auto max-lg:[scrollbar-width:none] lg:flex-col">
      {LINKS.map(([href, name]) => {
        const here = href === "/admin" ? path === href || path.startsWith("/admin/products") : path.startsWith(href);
        return <Link key={href} href={href} aria-current={here ? "page" : undefined} className="whitespace-nowrap rounded-lg px-3 py-2 text-[0.92rem] font-medium text-muted hover:text-ink aria-[current]:bg-raised aria-[current]:text-ink">{name}</Link>;
      })}
    </nav>
  );
}
