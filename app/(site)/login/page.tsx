import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  // Only ever send people on to one of our own course pages.
  const safe = typeof next === "string" && /^\/learn\/[a-z0-9-]+$/.test(next) ? next : "/my-courses";
  return (
    <main className="wrap grid min-h-[70vh] place-items-center py-14">
      <div className="panel w-full max-w-md p-6 sm:p-8">
        <h1 className="text-[1.6rem]">Sign in to your courses</h1>
        <p className="mb-6 mt-2 text-muted">There&apos;s no password to remember. We&apos;ll email you a code.</p>
        <LoginForm next={safe} />
      </div>
    </main>
  );
}
