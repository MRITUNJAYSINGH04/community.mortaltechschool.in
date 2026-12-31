import { day, PageHead, Table } from "@/components/admin/table";
import { adminPage } from "@/lib/page-guard";
import { listLeads } from "@/lib/store";

export default async function Page() {
  await adminPage();
  const leads = await listLeads();
  return (
    <>
      <PageHead title="Waitlists and sign-ups" note="People who asked for the cheat sheet or joined a waitlist.">{leads.length > 0 && <a className="btn" href="/api/admin/leads">Download as CSV</a>}</PageHead>
      <Table empty="No sign-ups yet." head={["Date", "Email", "Asked for"]} rows={leads.slice(0, 200).map((l) => ({ key: `${l.email} ${l.interest}`, cells: [<span key="d" className="whitespace-nowrap font-mono text-low">{day(l.created_at)}</span>, l.email, l.interest] }))} />
      {leads.length > 200 && <p className="mt-3 text-sm text-muted">Showing the newest 200. The CSV has them all.</p>}
    </>
  );
}
