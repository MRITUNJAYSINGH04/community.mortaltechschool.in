import Link from "next/link";
import { ProductList } from "@/components/admin/product-list";
import { adminPage } from "@/lib/page-guard";
import { checks } from "@/lib/setup-checks";
import { listAllProducts } from "@/lib/store";

export default async function Page() {
  await adminPage();
  const products = await listAllProducts();
  const missing = checks().filter((c) => !c.ok && !c.optional).length;
  return (
    <>
      {missing > 0 && <p className="panel mb-7 flex flex-wrap items-center justify-between gap-3 border-warn/40 px-5 py-4"><span>{missing} {missing === 1 ? "setting is" : "settings are"} missing, so some of the site won&apos;t work yet.</span><Link href="/admin/settings" className="btn btn-small">See what to add</Link></p>}
      <ProductList products={products} />
    </>
  );
}
