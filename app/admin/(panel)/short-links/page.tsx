/* Admin, Super links: turn a long address into a short one, and see its clicks. */
import { ShortLinks } from "@/components/admin/short-links";
import { minute, PageHead } from "@/components/admin/table";
import { adminPage } from "@/lib/page-guard";
import { listShortLinks } from "@/lib/short-links";
import { SITE } from "@/lib/site-url";

export default async function Page() {
  await adminPage("social");
  const links = await listShortLinks();
  return (
    <>
      <PageHead title="Super links" note="Paste any long link and get a short one on your own domain. Easy to type, easy to remember." />
      <ShortLinks site={SITE.replace("://www.", "://")} links={links.map((l) => ({ code: l.code, url: l.url, title: l.title, clicks: l.clicks, last: l.last_click ? minute(l.last_click) : "" }))} />
    </>
  );
}
