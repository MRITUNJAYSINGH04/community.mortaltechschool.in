import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Check a certificate", description: "Confirm that a Mortal Tech School certificate is genuine." };

export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string | string[] }> }) {
  const { id } = await searchParams;
  if (typeof id === "string" && id.trim()) redirect(`/verify/${encodeURIComponent(id.trim().slice(0, 40))}`);
  return (
    <main className="wrap max-w-2xl py-14">
      <h1 className="h1">Check a certificate</h1>
      <p className="mt-4 text-lg text-muted">Scan the code on the certificate, or type its ID here. We&apos;ll show you who it was issued to.</p>
      <form action="/verify" className="mt-8">
        <label htmlFor="id" className="label">Certificate ID</label>
        <div className="flex flex-col gap-3 sm:flex-row"><input id="id" name="id" required maxLength={40} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="MTS-2026-7K4Q-9XWM" className="field font-mono" /><button className="btn btn-main shrink-0">Check it</button></div>
      </form>
    </main>
  );
}
