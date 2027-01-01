import { notFound } from "next/navigation";
import { ProductEditor } from "@/components/admin/product-editor";
import { uuid } from "@/lib/http";
import { adminPage } from "@/lib/page-guard";
import { getZones } from "@/lib/region";
import { HOST } from "@/lib/site-url";
import { listAccounts } from "@/lib/social";
import { getForEditing, listAllProducts } from "@/lib/store";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await adminPage("courses");
  const id = uuid.safeParse((await params).id);
  const product = id.success ? await getForEditing(id.data) : undefined;
  if (!product) notFound();
  const others = (await listAllProducts()).filter((p) => p.kind !== "bundle").map(({ id, title }) => ({ id, title }));
  return <ProductEditor initial={product} others={others} zones={await getZones()} host={HOST} channels={(await listAccounts()).filter((a) => a.platform === "youtube").map(({ id, name }) => ({ id, name }))} />;
}
