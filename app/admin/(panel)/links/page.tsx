/* Admin, Link in bio: what the /links page shows. */
import { LinkPageEditor } from "@/components/admin/link-page";
import { PageHead } from "@/components/admin/table";
import { getLinkPage } from "@/lib/link-page";
import { adminPage } from "@/lib/page-guard";
import { closedWhy, listPayLinks } from "@/lib/pay-links";
import { allows } from "@/lib/sections";
import { SITE } from "@/lib/site-url";
import { listAllProducts } from "@/lib/store";

export default async function Page() {
  const admin = await adminPage("social");
  const [page, products, pay] = await Promise.all([getLinkPage(), listAllProducts(), allows(admin, "sales") ? listPayLinks() : []]);
  const ready = [
    ...products.filter((p) => p.published).map((p) => ({ title: p.title, url: `${SITE}/${p.hidden ? "p" : "courses"}/${p.slug}`, image: p.thumbnail, text: "" })),
    ...pay.filter((l) => !closedWhy(l)).map((l) => ({ title: l.title, url: `${SITE}/pay/${l.slug}`, image: "", text: "" })),
    { title: "Join the community", url: `${SITE}/community`, image: "", text: "" }, { title: "Visit the website", url: SITE, image: "", text: "" },
  ];
  return (
    <>
      <PageHead title="Link in bio" note="Your own Linktree: one page with all your links, for your Instagram, YouTube and LinkedIn bio." />
      <LinkPageEditor initial={page} site={SITE} ready={ready} />
    </>
  );
}
