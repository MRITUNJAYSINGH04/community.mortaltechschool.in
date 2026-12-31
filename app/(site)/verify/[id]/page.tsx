import type { Metadata } from "next";
import Link from "next/link";
import { Certificate } from "@/components/certificate";
import { getCertificate } from "@/lib/store";

export const metadata: Metadata = { title: "Check a certificate", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id).trim().toUpperCase();
  const found = /^MTS-[2-9A-Z]{4}-[2-9A-Z]{4}$/.test(id) ? await getCertificate(id) : undefined;
  return (
    <main className="wrap max-w-3xl py-14">
      {found?.valid ? (
        <>
          <h1 className="h1 mb-3">This certificate is genuine</h1>
          <p className="mb-8 text-muted">Mortal Tech School issued it to {found.name} for finishing every lesson. It shows course completion and is not an industry certification.</p>
          <Certificate name={found.name} title={found.title} id={found.id} date={new Date(found.issued_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })} />
        </>
      ) : (
        <>
          <h1 className="h1 mb-3">{found ? "This certificate is no longer valid" : "We didn't issue this certificate"}</h1>
          <p className="text-muted">{found ? "We issued it, but the course access behind it has since ended." : "Check the ID. It looks like MTS-7K4Q-9XWM."} Questions? Email <a className="link" href="mailto:mortaltechschool@gmail.com">mortaltechschool@gmail.com</a>.</p>
          <Link className="btn mt-6" href="/">Go to the home page</Link>
        </>
      )}
    </main>
  );
}
