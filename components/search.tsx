"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";
import { Icon } from "./ui";

const Context = createContext<{ search: string; setSearch: (text: string) => void }>({ search: "", setSearch: () => {} });
export const useSearch = () => useContext(Context);

export function SearchProvider({ children }: { children: ReactNode }) {
  const [search, setSearch] = useState("");
  return <Context value={{ search, setSearch }}>{children}</Context>;
}

const showCourses = () => document.getElementById("courses")?.scrollIntoView();

/** Filters the course cards as you type. From any other page, pressing Enter goes to them. */
export function SearchBox({ className = "" }: { className?: string }) {
  const { search, setSearch } = useSearch();
  const router = useRouter();
  const home = usePathname() === "/";
  return (
    <form role="search" className={`relative ${className}`} onSubmit={(e) => { e.preventDefault(); if (home) showCourses(); else router.push("/#courses"); }}>
      <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-low" />
      <input type="search" aria-label="Search courses" placeholder="Search courses or tools" maxLength={80} autoComplete="off" value={search}
        onChange={(e) => { if (home && !search) showCourses(); setSearch(e.target.value); }}
        className="h-10 w-full rounded-lg border border-line bg-surface pl-10 pr-3 text-base transition-colors placeholder:text-low hover:border-edge sm:text-[0.92rem]" />
    </form>
  );
}
