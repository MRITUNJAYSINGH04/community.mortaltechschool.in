import { day, PageHead, Table } from "@/components/admin/table";
import { adminPage } from "@/lib/page-guard";
import { FIELDS, PROFESSIONS, type Field, type Profession } from "@/lib/community";
import { listLeads, listMembers } from "@/lib/store";

export default async function Page() {
  await adminPage();
  const [members, leads] = await Promise.all([listMembers(), listLeads()]);
  return (
    <>
      <PageHead title="Community" note="People who joined through the community page.">{members.length > 0 && <a className="btn" href="/api/admin/leads?list=community">Download as CSV</a>}</PageHead>
      <Table empty="Nobody has joined yet." head={["Date", "Name", "Email", "Phone", "What they do"]} rows={members.slice(0, 200).map((m) => ({ key: m.email, cells: [<span key="d" className="whitespace-nowrap font-mono text-low">{day(m.created_at)}</span>, m.name, m.email, m.phone, m.category ? FIELDS[m.category as Field] : PROFESSIONS[m.profession as Profession]] }))} />
      {members.length > 200 && <p className="mt-3 text-sm text-muted">Showing the newest 200. The CSV has them all.</p>}
      <div className="h-12" />
      <PageHead title="Waitlists and sign-ups" note="People who asked for the cheat sheet or joined a waitlist.">{leads.length > 0 && <a className="btn" href="/api/admin/leads">Download as CSV</a>}</PageHead>
      <Table empty="No sign-ups yet." head={["Date", "Email", "Asked for"]} rows={leads.slice(0, 200).map((l) => ({ key: `${l.email} ${l.interest}`, cells: [<span key="d" className="whitespace-nowrap font-mono text-low">{day(l.created_at)}</span>, l.email, l.interest] }))} />
      {leads.length > 200 && <p className="mt-3 text-sm text-muted">Showing the newest 200. The CSV has them all.</p>}
    </>
  );
}
