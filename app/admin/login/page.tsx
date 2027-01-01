/* The admin sign-in. Before the site has a password, it shows the form that makes one. */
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
        <h1 className="mb-6 text-2xl">{ready ? "Admin sign-in" : "Set up the admin panel"}</h1>
        {ready ? <AdminLogin /> : <AdminSetup needsSecret={!appSecret()} />}
      </div>
    </main>
  );
}
