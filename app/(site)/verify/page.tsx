/* /verify: a box to type a certificate number into. */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { VerifyBox } from "@/components/verify-box";

export const metadata: Metadata = { title: "Verify a certificate", description: "Confirm that a Mortal Tech School certificate is genuine." };

export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string | string[] }> }) {
  const { id } = await searchParams, number = typeof id === "string" ? id.replace(/[#\s]/g, "").slice(0, 40) : "";
  if (number) redirect(`/verify/${encodeURIComponent(number)}`);
  return (
    <main className="wrap max-w-2xl py-14">
      <h1 className="h1">Verify a certificate</h1>
      <p className="mb-8 mt-4 text-lg text-muted">Scan the code on the certificate, or enter its number. We&apos;ll show you who completed which course.</p>
      <VerifyBox />
    </main>
  );
}
