/* /login: sign in, make an account, or reset a password. */
import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";
import { mailReady } from "@/lib/mail";
import { safeNext } from "@/lib/next-page";
import { getProviders } from "@/lib/supabase";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

const PROBLEMS: Record<string, string> = {
  provider: "That way of signing in isn't set up yet. Use your email instead.",
  cancelled: "Sign-in was cancelled or took too long. Try again.",
  busy: "Too many attempts. Wait 15 minutes and try again.",
  unverified: "That account has no verified email address, so we can't use it. Verify it there first, or use your email and a password here.",
  closed: "This account is closed. Write to mortaltechschool@gmail.com if you think that's a mistake.",
  failed: "Something went wrong while signing you in. Try again, or use your email.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[]; problem?: string | string[]; new?: string | string[] }> }) {
  const [{ next, problem, new: fresh }, providers, codes] = await Promise.all([searchParams, getProviders(), mailReady()]);
  const message = typeof problem === "string" && Object.hasOwn(PROBLEMS, problem) ? PROBLEMS[problem] : "";
  return (
    <main className="wrap grid min-h-[75vh] place-items-center py-14">
      <div className="panel w-full max-w-md p-6 sm:p-8">
        <h1 className="text-[1.6rem]">Welcome</h1>
        <p className="mb-6 mt-2 text-muted">Create an account in a few seconds, or sign in. Bought something here? Use the same email.</p>
        {message && <p role="alert" className="mb-5 border-l-2 border-warn pl-3 text-sm">{message}</p>}
        <LoginForm next={safeNext(next)} providers={providers} codes={codes} isNew={fresh === "1"} />
      </div>
    </main>
  );
}
