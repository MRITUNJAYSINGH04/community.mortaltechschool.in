/* The frame around the admin panel: its menu, and a check that someone is signed in. Opening any page here also sends posts and messages that are due. */
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AdminNav } from "@/components/admin/nav";
import { SignOut } from "@/components/sign-out";
import { Logo, LogoMark } from "@/components/ui";
import { after } from "next/server";
import { runDue } from "@/lib/worker";
import { adminPage } from "@/lib/page-guard";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function Layout({ children }: { children: ReactNode }) {
  const admin = await adminPage("any");
  const end = <><Link href="/" className="btn btn-small">View site</Link><SignOut url="/api/admin/logout" to="/admin/login" /></>;
  after(() => runDue(60)); // posts still go out without the minute clock, as long as someone is working here
  return (
    <div className="lg:grid lg:grid-cols-[14.5rem_minmax(0,1fr)]">
      <header className="z-30 border-line bg-surface max-lg:sticky max-lg:top-0 max-lg:flex max-lg:h-[4.25rem] max-lg:items-center max-lg:gap-3 max-lg:border-b max-lg:px-3 short:max-lg:relative lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:p-3.5">
        <Link href="/admin" aria-label="Mortal Tech School, dashboard" className="rounded-lg px-1.5 lg:mb-4 lg:mt-1"><span className="max-lg:hidden"><Logo /></span><span className="grid size-11 place-items-center lg:hidden"><LogoMark /></span></Link>
        <AdminNav admin={admin} end={end} />
        <div className="mt-4 flex gap-2 max-lg:hidden *:flex-1">{end}</div>
      </header>
      <main className="build w-full min-w-0 max-w-[82rem] px-4 py-6 sm:px-5 lg:px-9 lg:py-7">{children}</main>
    </div>
  );
}
