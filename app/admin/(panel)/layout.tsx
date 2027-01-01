import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AdminNav } from "@/components/admin/nav";
import { SignOut } from "@/components/sign-out";
import { Logo } from "@/components/ui";
import { after } from "next/server";
import { runDue } from "@/lib/worker";
import { adminPage } from "@/lib/page-guard";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function Layout({ children }: { children: ReactNode }) {
  const admin = await adminPage("any");
  after(() => runDue(60)); // posts still go out without the minute clock, as long as someone is working here
  return (
    <div className="lg:grid lg:grid-cols-[14.5rem_minmax(0,1fr)]">
      <header className="z-30 border-line bg-surface max-lg:sticky max-lg:top-0 max-lg:h-[7.25rem] max-lg:border-b max-lg:px-3 max-lg:pt-3 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:p-3.5">
        <div className="flex items-center justify-between gap-4 max-lg:mb-2.5 lg:mb-4 lg:mt-1"><Link href="/admin" className="rounded-lg px-1.5"><Logo short /></Link><span className="lg:hidden"><SignOut url="/api/admin/logout" to="/admin/login" /></span></div>
        <AdminNav admin={admin} />
        <div className="mt-4 flex gap-2 max-lg:hidden *:flex-1"><Link href="/" className="btn btn-small">View site</Link><SignOut url="/api/admin/logout" to="/admin/login" /></div>
      </header>
      <main className="build w-full min-w-0 max-w-[82rem] px-5 py-7 lg:px-9">{children}</main>
    </div>
  );
}
