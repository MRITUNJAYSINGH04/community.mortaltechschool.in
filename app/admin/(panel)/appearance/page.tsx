/* Admin, Appearance: change the site's words, colours, pictures and sections, preview them, then publish. */
import { AppearanceEditor } from "@/components/admin/appearance";
import { adminPage } from "@/lib/page-guard";
import { complete } from "@/lib/site-content";
import { readContent } from "@/lib/site-input";
import { getDraft, getPublished, listVersions } from "@/lib/site-store";

export default async function Page() {
  await adminPage("site");
  const [draft, live, versions] = await Promise.all([getDraft(), getPublished(), listVersions()]);
  return <AppearanceEditor initial={readContent(draft ?? live ?? {}) ?? complete(null)} hasDraft={Boolean(draft)} versions={versions.map((v) => ({ ...v, at: new Date(v.at).toISOString() }))} />;
}
