/* One question after joining with Google or GitHub: student or working? */
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AboutStep } from "@/components/about-step";
import { getViewer } from "@/lib/http";
import { safeNext } from "@/lib/next-page";
import { hasAccount } from "@/lib/session";
import { getUser } from "@/lib/users";

export const metadata: Metadata = { title: "Welcome", robots: { index: false } };

/** One question after signing up with Google or GitHub. */
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const [{ next }, viewer] = await Promise.all([searchParams, getViewer()]), to = safeNext(next);
  if (!hasAccount(viewer)) redirect("/login");
  const user = await getUser(viewer.email);
  if (user?.profession) redirect(to);
  return (
    <main className="wrap grid min-h-[75vh] place-items-center py-14">
      <div className="panel w-full max-w-md p-6 sm:p-8">
        <h1 className="text-[1.6rem]">{user?.name ? `Welcome, ${user.name.split(" ")[0]}` : "Welcome"}</h1>
        <p className="mb-6 mt-2 text-muted">One quick question: what do you do?</p>
        <AboutStep to={to} />
        <Link href={to} className="link mt-5 inline-block text-sm text-low">Skip for now</Link>
      </div>
    </main>
  );
}
