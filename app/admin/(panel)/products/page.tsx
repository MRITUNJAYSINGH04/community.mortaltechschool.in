/* Admin, Digital products: the list of everything that isn't a course. */
import { ProductList } from "@/components/admin/product-list";
import { adminPage } from "@/lib/page-guard";
import { SITE } from "@/lib/site-url";
import { listAllProducts } from "@/lib/store";

export default async function Page() {
  await adminPage("courses");
  return <ProductList site={SITE} products={(await listAllProducts()).filter((p) => p.kind !== "course")} />;
}
