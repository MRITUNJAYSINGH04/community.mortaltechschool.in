import Link from "next/link";
import { Range, rangeFrom } from "@/components/admin/range";
import { Crowd } from "@/components/admin/crowd";
import { Takings } from "@/components/admin/takings";
import { ReportOverview } from "@/components/admin/report-overview";
import { PageHead, Table } from "@/components/admin/table";
import { Sheet } from "@/components/admin/sheet";
import { adminPage } from "@/lib/page-guard";
import { format } from "@/lib/pricing";
import { listSettlements, paymentsReady, type Settlement } from "@/lib/razorpay";
import { getSheet, getTakings } from "@/lib/reports";
import { sheetNames } from "@/lib/sheet-names";

const TABS = [["overview", "Overview"], ["revenue", "Revenue"], ["visitors", "Visitors"], ["transactions", "Transactions"], ["unfinished", "Unfinished payments"], ["settlements", "Settlements"]] as const;
type Search = Promise<{ days?: string | string[]; tab?: string | string[] }>;

export default async function Page({ searchParams }: { searchParams: Search }) {
  await adminPage("sales");
  const asked = (await searchParams).tab, tab = TABS.find(([id]) => id === asked)?.[0] ?? "overview", days = await rangeFrom(searchParams);
  return (
    <>
      <PageHead title="Reports" note={{ overview: "Days start at midnight, India time.", revenue: "What you earned, today and over time. Days start at midnight, India time.", visitors: "Which countries and cities people open your site from.", transactions: "Every payment checked with Razorpay. Make refunds in Razorpay: access closes here by itself.", unfinished: "People who got as far as paying and stopped. A friendly message often helps.", settlements: "Money Razorpay has sent to your bank, straight from Razorpay." }[tab]}>{(tab === "overview" || tab === "visitors") && <Range path="/admin/reports" days={days} extra={tab === "visitors" ? "&tab=visitors" : ""} />}</PageHead>
      <nav aria-label="Reports" className="mb-6 flex flex-wrap pl-px pt-px">{TABS.map(([id, name]) => <Link key={id} href={`/admin/reports?tab=${id}`} aria-current={id === tab ? "page" : undefined} className="chip inline-flex items-center whitespace-nowrap px-4 aria-[current]:border-ink aria-[current]:bg-ink aria-[current]:text-canvas">{name}</Link>)}</nav>
      {tab === "overview" ? <ReportOverview days={days} /> : tab === "revenue" ? <Takings {...await getTakings()} /> : tab === "visitors" ? <Crowd days={days} /> : tab === "settlements" ? <Settlements /> : <Sheet key={tab} name={tab} sheet={await getSheet(tab === "transactions" ? "orders" : "unfinished", sheetNames)} empty={tab === "transactions" ? "No payments yet." : "Nobody has stopped half-way."} />}
    </>
  );
}

async function Settlements() {
  if (!paymentsReady()) return <p className="panel px-6 py-10 text-center text-muted">Razorpay isn&apos;t connected.</p>;
  const found = await listSettlements().catch((error: Error) => error.message);
  if (typeof found === "string") return <p role="alert" className="panel px-6 py-10 text-center text-muted">Razorpay didn&apos;t give the list: {found}</p>;
  const rupees = (paise: number) => <span className="font-mono">{format(paise / 100, "INR")}</span>;
  return <Table empty="No settlements yet. Razorpay usually pays out a few working days after a sale." head={["Date", "Amount", "Fees", "Tax", "Status", "Bank reference"]} rows={found.map((s: Settlement) => ({ key: s.id, cells: [<span key="d" className="whitespace-nowrap font-mono text-low">{new Date(s.created_at * 1000).toISOString().slice(0, 10)}</span>, rupees(s.amount), rupees(s.fees), rupees(s.tax), s.status === "processed" ? <span key="s" className="text-ok">Paid to bank</span> : <span key="s">{s.status}</span>, <span key="u" className="font-mono text-low">{s.utr ?? ""}</span>] }))} />;
}
