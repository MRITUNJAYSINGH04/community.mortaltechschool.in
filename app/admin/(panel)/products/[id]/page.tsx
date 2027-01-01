/* Admin, the editor for one course, product or bundle. */
import { notFound } from "next/navigation";
import { ProductEditor } from "@/components/admin/product-editor";
import { uuid } from "@/lib/http";
import { adminPage } from "@/lib/page-guard";
import { listCoupons } from "@/lib/coupons";
import { paymentsReady } from "@/lib/razorpay";
import { getZones } from "@/lib/region";
import { allows } from "@/lib/sections";
import { HOST } from "@/lib/site-url";
import { listAccounts } from "@/lib/social";
import { getForEditing, listAllProducts } from "@/lib/store";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const admin = await adminPage("courses");
  const id = uuid.safeParse((await params).id);
  const product = id.success ? await getForEditing(id.data) : undefined;
  if (!product) notFound();
  const others = (await listAllProducts()).filter((p) => p.kind !== "bundle").map(({ id, title }) => ({ id, title }));
  // Codes belong to the sales part of the panel, so someone who only edits courses doesn't see them.
  const coupons = allows(admin, "sales") ? (await listCoupons()).filter((c) => !c.product_id || c.product_id === product.id).map((c) => ({ ...c, expires_at: c.expires_at && new Date(c.expires_at).toISOString() })) : null;
  return <ProductEditor coupons={coupons} payments={paymentsReady()} initial={product} others={others} zones={await getZones()} host={HOST} channels={(await listAccounts()).filter((a) => a.platform === "youtube").map(({ id, name }) => ({ id, name }))} />;
}
