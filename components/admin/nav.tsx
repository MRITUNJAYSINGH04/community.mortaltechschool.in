/* Admin: the menu. Each link shows only to people who may open that part. */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { allows, type Admin, type Section } from "@/lib/sections";

type Item = [href: string, name: string, section: Section | "any" | "owner"];
const GROUPS: [string, Item[]][] = [
  ["", [["/admin", "Dashboard", "any"]]],
  ["Sell", [["/admin/courses", "Courses", "courses"], ["/admin/products", "Digital products", "courses"], ["/admin/payments", "Payment links", "sales"], ["/admin/pricing", "Prices and coupons", "sales"], ["/admin/orders", "Orders", "sales"], ["/admin/reports", "Reports", "sales"]]],
  ["People", [["/admin/users", "Learners", "people"], ["/admin/certificates", "Certificates", "people"], ["/admin/sheets", "Sheets", "people"], ["/admin/communities", "Communities", "people"], ["/admin/reviews", "Reviews", "people"], ["/admin/inbox", "Inbox", "inbox"]]],
  ["Grow", [["/admin/social", "Social posts", "social"], ["/admin/social/auto-dm", "Auto DM", "social"], ["/admin/social/youtube", "YouTube", "social"], ["/admin/links", "Link in bio", "social"], ["/admin/short-links", "Super links", "social"], ["/admin/social/accounts", "Accounts", "social"]]],
  ["Site", [["/admin/appearance", "Appearance", "site"], ["/admin/settings", "Settings", "owner"]]],
];
const ALL = GROUPS.flatMap(([, items]) => items);

/** The admin menu: a column on a computer, one button that opens it on a phone. `end` goes under the links on a phone only. */
export function AdminNav({ admin, end }: { admin: Admin; end: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  // The longest address that fits is the page we are on, so "Accounts" doesn't light up "Social posts" too.
  const here = ALL.filter(([href]) => path === href || (href !== "/admin" && path.startsWith(`${href}/`))).sort((a, b) => b[0].length - a[0].length)[0];
  useEffect(() => { if (!open) return; const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false); addEventListener("keydown", close); return () => removeEventListener("keydown", close); }, [open]);
  return (
    <>
      <button type="button" aria-expanded={open} aria-controls="admin-menu" className="btn btn-small min-w-0 flex-1 justify-between lg:hidden" onClick={() => setOpen(!open)}><span className="truncate">{here?.[1] ?? "Menu"}</span><span className="text-muted">{open ? "Close" : "Menu"}</span></button>
      <nav id="admin-menu" aria-label="Admin" className={`thin-scroll gap-x-6 gap-y-5 lg:gap-y-3 max-lg:absolute max-lg:inset-x-0 max-lg:top-full max-lg:max-h-[calc(100dvh-4.25rem)] max-lg:grid-cols-2 max-lg:overflow-y-auto max-lg:border-b max-lg:border-line max-lg:bg-surface max-lg:p-4 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:overflow-y-auto ${open ? "max-lg:grid" : "max-lg:hidden"}`}>
        {GROUPS.map(([title, items]) => {
          const mine = items.filter(([, , section]) => allows(admin, section));
          return mine.length > 0 && (
            <div key={title} className={title ? "" : "max-lg:col-span-2"}>
              {title && <p className="mb-0.5 px-3 text-xs font-medium text-low">{title}</p>}
              <ul>{mine.map(([href, name]) => <li key={href}><Link href={href} onClick={() => setOpen(false)} aria-current={here?.[0] === href ? "page" : undefined} className="block whitespace-nowrap border-l-2 border-transparent px-3 py-1.5 text-[0.9rem] lg:py-[0.2rem] font-medium text-muted transition-colors hover:text-ink aria-[current]:border-signal aria-[current]:bg-raised aria-[current]:text-ink max-lg:py-2.5">{name}</Link></li>)}</ul>
            </div>
          );
        })}
        <div className="col-span-2 flex gap-3 border-t border-line pt-4 *:flex-1 lg:hidden">{end}</div>
      </nav>
    </>
  );
}
