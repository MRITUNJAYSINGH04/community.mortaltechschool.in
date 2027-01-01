/* /products: PDFs, toolkits and bundles. */
import type { Metadata } from "next";
import Link from "next/link";
import { Catalog } from "@/components/catalog";
import { LeadForm } from "@/components/lead-form";
import { getCatalog } from "@/lib/region";

const list = async () => (await getCatalog()).filter((p) => p.kind !== "course");

export async function generateMetadata(): Promise<Metadata> {
  return { title: "Products", description: "PDF guides, toolkits, templates and bundles from Mortal Tech School.", alternates: { canonical: "/products" }, ...(!(await list()).length && { robots: { index: false } }) };
}

/** Everything that isn't a course. */
export default async function Page() {
  const products = await list();
  return (
    <main className="wrap overflow-x-clip pb-20 pt-12 lg:pt-16">
      <h1 className="h1">Products</h1>
      <p className="mb-9 mt-4 max-w-2xl text-lg text-muted">Guides, toolkits and bundles you can open the moment you get them.</p>
      {products.length > 0 ? <Catalog products={products} /> : (
        <div className="panel grid items-start gap-x-12 gap-y-8 p-6 sm:p-8 lg:grid-cols-2">
          <div><h2 className="text-[1.5rem]">The first ones are being made</h2><p className="mt-2 text-muted">Leave your email and we&apos;ll write once, when they open. Until then, have a look at the masterclass.</p><Link href="/courses" className="btn mt-5">See the courses</Link></div>
          <LeadForm interest="products" button="Tell me first" done={<p className="font-semibold">Saved. We&apos;ll write when the first product opens.</p>} />
        </div>
      )}
    </main>
  );
}
