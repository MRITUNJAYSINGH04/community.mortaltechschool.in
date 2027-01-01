import { day, PageHead, Search, searchFrom, Table } from "@/components/admin/table";
import { adminPage } from "@/lib/page-guard";
import { decimals, format } from "@/lib/pricing";
import { listOrders } from "@/lib/store";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  await adminPage("sales");
  const search = await searchFrom(searchParams);
  const orders = await listOrders(search);
  return (
    <>
      <PageHead title="Orders" note="Payments we have checked with Razorpay. Make refunds in Razorpay: access closes here by itself."><Search value={search} hint="Email, order or payment ID" /></PageHead>
      <Table empty={search ? "No payments match that search." : "No payments yet."} head={["Date", "Email", "Product", "Amount", "Country", "Payment ID", "Status"]}
        rows={orders.map((o) => ({ key: o.id, cells: [<span key="d" className="whitespace-nowrap font-mono text-low">{day(o.created_at)}</span>, o.email, o.title, <span key="a" className="font-mono">{format(o.amount / 10 ** decimals(o.currency), o.currency)}</span>, o.country ?? "Unknown", <span key="p" className="font-mono text-low">{o.payment_id}</span>, o.status === "paid" ? <span key="s" className="text-ok">Paid</span> : <span key="s" className="text-warn">Refunded</span>] }))} />
    </>
  );
}
