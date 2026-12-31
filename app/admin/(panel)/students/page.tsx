import { AccessButton, GrantForm } from "@/components/admin/access";
import { day, PageHead, Search, searchFrom, Table } from "@/components/admin/table";
import { adminPage } from "@/lib/page-guard";
import { listAccess, listAllProducts } from "@/lib/store";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  await adminPage();
  const search = await searchFrom(searchParams);
  const [access, products] = await Promise.all([listAccess(search.toLowerCase()), listAllProducts()]);
  return (
    <>
      <PageHead title="Students"><Search value={search} hint="Email" /></PageHead>
      <section className="panel mb-8 p-5"><h2 className="mb-4 text-lg">Give someone access</h2><GrantForm products={products.map(({ id, title }) => ({ id, title }))} /></section>
      <Table empty={search ? "No students match that search." : "No students yet."} head={["Email", "Product", "From", "Since", "Access"]}
        rows={access.map((a) => ({ key: a.id, cells: [a.email, a.title, a.order_id ? <span key="o" className="font-mono text-low">{a.order_id}</span> : "You added them", <span key="d" className="whitespace-nowrap font-mono text-low">{day(a.created_at)}</span>, <AccessButton key="b" id={a.id} email={a.email} revoked={Boolean(a.revoked_at)} />] }))} />
    </>
  );
}
