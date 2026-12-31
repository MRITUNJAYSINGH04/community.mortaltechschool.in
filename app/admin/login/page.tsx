import type { Metadata } from "next";
import { connection } from "next/server";
import { AdminLogin, AdminSetup } from "@/components/admin/login-form";
import { appSecret } from "@/lib/app-secret";
import { adminReady } from "@/lib/session";

export const metadata: Metadata = { title: "Admin sign-in", robots: { index: false } };

export default async function Page() {
  await connection();
  const ready = adminReady();
  return (
    <main className="wrap grid min-h-dvh place-items-center py-10">
      <div className="panel w-full max-w-md p-6 sm:p-8">
        <h1 className="mb-6 text-2xl">{ready || process.env.ADMIN_EMAILS ? "Admin sign-in" : "Set up the admin panel"}</h1>
        {process.env.ADMIN_EMAILS && <a href="/login" className="btn btn-main mb-6 w-full">Sign in with your own account</a>}
        {ready ? <AdminLogin /> : !process.env.ADMIN_EMAILS ? <AdminSetup needsSecret={!appSecret()} /> : (
          <details><summary className="flex min-h-10 cursor-pointer items-center text-sm text-muted hover:text-ink">Set up a password as a second way in</summary><div className="pt-3"><AdminSetup needsSecret={!appSecret()} /></div></details>
        )}
      </div>
    </main>
  );
}
