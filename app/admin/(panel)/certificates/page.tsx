/* Admin, Certificates: see every certificate, or make one for anybody. */
import { CertificateMaker, DeleteCertificate, OwnAddresses } from "@/components/admin/certificate-maker";
import { Copy } from "@/components/admin/copy";
import { day, PageHead, Search, searchFrom, Table } from "@/components/admin/table";
import { addressOf, numberOf } from "@/lib/certificate-path";
import { adminPage } from "@/lib/page-guard";
import { contact } from "@/lib/phone";
import { HOST } from "@/lib/site-url";
import { readSetting } from "@/lib/settings";
import { listAllProducts, listCertificates } from "@/lib/store";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const admin = await adminPage("people"), q = await searchFrom(searchParams);
  const [certificates, products, own] = await Promise.all([listCertificates(q), listAllProducts(), readSetting<{ on: boolean }>("subdomains")]);
  return (
    <>
      <PageHead title="Certificates" note="Students get theirs by themselves when they reach the pass mark. Here you can also make one for anybody." />
      <CertificateMaker host={HOST} today={day(new Date())} courses={products.filter((p) => p.kind === "course").map((p) => p.title)} />
      <div className="mb-4 mt-12 flex flex-wrap items-end justify-between gap-4"><h2 className="text-[1.3rem]">All certificates</h2><Search value={q} hint="Name, email or number" /></div>
      <Table head={["Number", "Name", "Course", "Date", "Given", ""]} empty={q ? "No certificate matches that." : "No certificates yet."} rows={certificates.map((c) => ({
        key: c.id,
        cells: [
          <a key="id" className="link font-mono" href={`/verify/${c.id}`} target="_blank" rel="noreferrer">{numberOf(c.id)}</a>, c.name, c.title, <span key="day" className="whitespace-nowrap font-mono">{day(c.issued_at)}</span>,
          c.manual ? "Made by you" : contact(c.email),
          <span key="do" className="flex justify-end gap-2"><a className="btn btn-small" href={`/verify/${c.id}/certificate.pdf`} download>PDF</a><a className="btn btn-small" href={`/verify/${c.id}/certificate.png`} download>PNG</a><Copy text={`https://${addressOf(c.path ?? `verify/${c.id}`, c.own, HOST)}`} label="Copy link" /><DeleteCertificate id={c.id} name={c.name} /></span>,
        ],
      }))} />
      {admin.owner && <OwnAddresses on={Boolean(own?.on)} host={HOST} />}
    </>
  );
}
