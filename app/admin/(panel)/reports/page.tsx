/* Admin, Reports: overview, revenue and payments, visitors, and what Razorpay has paid to the bank. */
import Link from "next/link";
import { Range, rangeFrom } from "@/components/admin/range";
import { Crowd } from "@/components/admin/crowd";
import { Takings } from "@/components/admin/takings";
import { ReportOverview } from "@/components/admin/report-overview";
import { PageHead, Table } from "@/components/admin/table";
import { Payments, type Show } from "@/components/admin/payments";
import { ProductPick } from "@/components/admin/product-pick";
import { adminPage } from "@/lib/page-guard";
import { format } from "@/lib/pricing";
import { listSettlements, paymentsReady, type Settlement } from "@/lib/razorpay";
import { getPayments, getTakings, PAYMENT_LIMIT } from "@/lib/reports";

const TABS = [["overview", "Overview"], ["revenue", "Revenue"], ["visitors", "Visitors"], ["settlements", "Settlements"]] as const;
type Search = Promise<{ days?: string | string[]; tab?: string | string[]; product?: string | string[]; show?: string | string[] }>;

export default async function Page({ searchParams }: { searchParams: Search }) {
  await adminPage("sales");
  const { tab: asked, product, show } = await searchParams, tab = TABS.find(([id]) => id === asked)?.[0] ?? "overview", days = await rangeFrom(searchParams);
  return (
    <>
      <PageHead title="Reports" note={{ overview: "Days start at midnight, India time.", revenue: "What you earned, who paid and who stopped half-way. Days start at midnight, India time.", visitors: "Which countries and cities people open your site from.", settlements: "Money Razorpay has sent to your bank, straight from Razorpay." }[tab]}>{(tab === "overview" || tab === "visitors") && <Range path="/admin/reports" days={days} extra={tab === "visitors" ? "&tab=visitors" : ""} />}</PageHead>
      <nav aria-label="Reports" className="mb-6 flex flex-wrap pl-px pt-px">{TABS.map(([id, name]) => <Link key={id} href={`/admin/reports?tab=${id}`} aria-current={id === tab ? "page" : undefined} className="chip inline-flex items-center whitespace-nowrap px-4 aria-[current]:border-ink aria-[current]:bg-ink aria-[current]:text-canvas">{name}</Link>)}</nav>
      {tab === "overview" ? <ReportOverview days={days} /> : tab === "revenue" ? <Revenue product={typeof product === "string" && /^[0-9a-f-]{36}$/.test(product) ? product : ""} show={show === "paid" || show === "stopped" || show === "refunded" ? show : "all"} /> : tab === "visitors" ? <Crowd days={days} /> : <Settlements />}
    </>
  );
}

async function Revenue({ product, show }: { product: string; show: Show }) {
  const [takings, every] = await Promise.all([getTakings(product), getPayments()]), items = new Map(every.toReversed().map((p) => [p.item, p.title]));
  return (
    <>
      {items.size > 1 && <div className="mb-4 flex justify-end"><ProductPick items={[...items]} value={product} /></div>}
      <Takings key={product} {...takings} />
      <Payments key={`${product}${show}`} payments={product ? every.filter((p) => p.item === product) : every} now={await clock()} limit={PAYMENT_LIMIT} start={show} />
    </>
  );
}
/** Read once on the server, so the page in the browser agrees with it. */
const clock = async () => Date.now();

async function Settlements() {
  if (!paymentsReady()) return <p className="panel px-6 py-10 text-center text-muted">Razorpay isn&apos;t connected.</p>;
  const found = await listSettlements().catch((error: Error) => error.message);
  if (typeof found === "string") return <p role="alert" className="panel px-6 py-10 text-center text-muted">Razorpay didn&apos;t give the list: {found}</p>;
  const rupees = (paise: number) => <span className="font-mono">{format(paise / 100, "INR")}</span>;
  return <Table empty="No settlements yet. Razorpay usually pays out a few working days after a sale." head={["Date", "Amount", "Fees", "Tax", "Status", "Bank reference"]} rows={found.map((s: Settlement) => ({ key: s.id, cells: [<span key="d" className="whitespace-nowrap font-mono text-low">{new Date(s.created_at * 1000).toISOString().slice(0, 10)}</span>, rupees(s.amount), rupees(s.fees), rupees(s.tax), s.status === "processed" ? <span key="s" className="text-ok">Paid to bank</span> : <span key="s">{s.status}</span>, <span key="u" className="font-mono text-low">{s.utr ?? ""}</span>] }))} />;
}
