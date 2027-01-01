"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [["/admin", "Overview"], ["/admin/appearance", "Appearance"], ["/admin/courses", "Courses"], ["/admin/products", "Products"], ["/admin/users", "Users"], ["/admin/orders", "Orders"], ["/admin/analytics", "Analytics"], ["/admin/signups", "Waitlists"], ["/admin/settings", "Settings"]] as const;

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="flex gap-1 max-lg:overflow-x-auto max-lg:[scrollbar-width:none] lg:flex-col">
      {LINKS.map(([href, name]) => {
        const here = href === "/admin" ? path === href : path.startsWith(href);
        return <Link key={href} href={href} aria-current={here ? "page" : undefined} className="whitespace-nowrap px-3 py-2 text-[0.92rem] font-medium text-muted transition-colors hover:text-ink aria-[current]:bg-raised aria-[current]:text-ink lg:border-l-2 lg:border-transparent lg:aria-[current]:border-signal">{name}</Link>;
      })}
    </nav>
  );
}
