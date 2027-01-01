/* Admin, Prices and coupons: what each part of the world pays, and discount codes. */
import { Coupons } from "@/components/admin/coupons";
import { PageHead } from "@/components/admin/table";
import { ZoneForm } from "@/components/admin/zone-form";
import { listCoupons } from "@/lib/coupons";
import { adminPage } from "@/lib/page-guard";
import { getRates, getZones } from "@/lib/region";
import { listAllProducts } from "@/lib/store";

export default async function Page() {
  await adminPage("sales");
  const [zones, rates, coupons, products] = await Promise.all([getZones(), getRates(), listCoupons(), listAllProducts()]);
  const paid = products.filter((p) => p.price.INR > 0);
  return (
    <>
      <PageHead title="Prices and coupons" note="You set one price in rupees. Each visitor sees it in their own money, at the level you choose for their part of the world." />
      <ZoneForm saved={zones} rates={rates} auto={paid.filter((p) => p.price.auto).length} all={paid.length} />
      <h2 className="mb-4 mt-12 text-[1.4rem]">Discount codes</h2>
      <Coupons coupons={coupons.map((c) => ({ ...c, expires_at: c.expires_at && new Date(c.expires_at).toISOString() }))} products={paid.map(({ id, title }) => ({ id, title }))} />
    </>
  );
}
