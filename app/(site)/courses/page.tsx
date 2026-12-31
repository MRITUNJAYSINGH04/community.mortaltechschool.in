import type { Metadata } from "next";
import { Catalog } from "@/components/catalog";
import { getCatalog } from "@/lib/region";

export const metadata: Metadata = { title: "All courses and toolkits", description: "Every Mortal Tech School course and toolkit in one place: ethical hacking, cybersecurity, OSINT and AI.", alternates: { canonical: "/courses" } };

export default async function Page() {
  return (
    <main className="wrap overflow-x-clip pb-20 pt-12 lg:pt-16">
      <h1 className="h1">Courses and toolkits</h1>
      <p className="mb-9 mt-4 max-w-2xl text-lg text-muted">Everything we teach, in one place. Open any course to read its full lesson list before you start.</p>
      <Catalog products={await getCatalog()} />
    </main>
  );
}
