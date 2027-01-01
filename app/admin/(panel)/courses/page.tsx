import { ProductList } from "@/components/admin/product-list";
import { adminPage } from "@/lib/page-guard";
import { listAllProducts } from "@/lib/store";

export default async function Page() {
  await adminPage();
  return <ProductList courses products={(await listAllProducts()).filter((p) => p.kind === "course")} />;
}
