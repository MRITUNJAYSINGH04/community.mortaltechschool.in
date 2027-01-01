/* Admin, the short form that makes a product and gives back its link. */
import { PageForm } from "@/components/admin/page-form";
import { PageHead } from "@/components/admin/table";
import { adminPage } from "@/lib/page-guard";
import { getZones } from "@/lib/region";
import { SITE } from "@/lib/site-url";
import { listAllProducts } from "@/lib/store";

export default async function Page() {
  await adminPage("courses");
  const [zones, products] = await Promise.all([getZones(), listAllProducts()]);
  return (
    <>
      <PageHead title="Create a payment page" note="Fill this in and you get a link to share. People pay through Razorpay and get the files at once." />
      <PageForm zones={zones} site={SITE} products={products.filter((p) => p.kind !== "bundle" && p.price.INR > 0).map(({ id, title }) => ({ id, title }))} />
    </>
  );
}
