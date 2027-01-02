/* Admin, Sheets: learners, forms, orders and waitlists as tables that download as CSV. */
import Link from "next/link";
import { Sheet } from "@/components/admin/sheet";
import { PageHead } from "@/components/admin/table";
import { query } from "@/lib/db";
import { adminPage } from "@/lib/page-guard";
import { getSheet, isSheet, SHEETS, type SheetId } from "@/lib/reports";
import { allows } from "@/lib/sections";
import { sheetNames } from "@/lib/sheet-names";

export default async function Page({ searchParams }: { searchParams: Promise<{ sheet?: string | string[] }> }) {
  const admin = await adminPage("people"), { sheet: asked } = await searchParams;
  const mine = (Object.keys(SHEETS) as SheetId[]).filter((id) => allows(admin, "sales") || (id !== "orders" && id !== "unfinished"));
  const id = typeof asked === "string" && isSheet(asked) && mine.includes(asked) ? asked : "learners";
  const [data, [counts]] = await Promise.all([getSheet(id, sheetNames, allows(admin, "sales")), query<Record<SheetId, number>>("select (select count(*)::int from users) as learners, (select count(*)::int from community_members) as community, (select count(*)::int from orders where status <> 'created') as orders, (select count(*)::int from leads) as waitlists")]);
  return (
    <>
      <PageHead title="Sheets" note="Everyone and everything in one place. Choose a category to see only those, select a column's name to sort, and a row's number to open it." />
      <nav aria-label="Sheets" className="mb-6 flex flex-wrap pl-px pt-px">{mine.map((s) => <Link key={s} href={`/admin/sheets?sheet=${s}`} aria-current={s === id ? "page" : undefined} className="chip inline-flex items-center whitespace-nowrap px-4 aria-[current]:border-ink aria-[current]:bg-ink aria-[current]:text-canvas">{SHEETS[s]}{counts?.[s] !== undefined && <span className="ml-2 font-mono">{counts[s]}</span>}</Link>)}</nav>
      <Sheet key={id} name={id} sheet={data} empty="Nothing here yet." />
    </>
  );
}
