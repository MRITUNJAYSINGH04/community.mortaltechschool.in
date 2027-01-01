/* /courses: every course, with a search and filters. */
import type { Metadata } from "next";
import { Catalog } from "@/components/catalog";
import { getContent } from "@/lib/content";
import { getCatalog } from "@/lib/region";

export const metadata: Metadata = { title: "Courses", description: "Every Mortal Tech School course in one place.", alternates: { canonical: "/courses" } };

export default async function Page() {
  const [products, { coursesPage }] = await Promise.all([getCatalog(), getContent()]);
  return (
    <main className="wrap overflow-x-clip pb-20 pt-12 lg:pt-16">
      <h1 className="h1">{coursesPage.title}</h1>
      <p className="mb-9 mt-4 max-w-2xl text-lg text-muted">{coursesPage.text}</p>
      <Catalog products={products.filter((p) => p.kind === "course")} />
    </main>
  );
}
