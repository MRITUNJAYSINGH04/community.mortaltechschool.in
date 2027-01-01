import Link from "next/link";
import { DayChart } from "@/components/admin/day-chart";
import { PageHead, Table } from "@/components/admin/table";
import { getAnalytics } from "@/lib/events";
import { adminPage } from "@/lib/page-guard";
import { format } from "@/lib/pricing";

const RANGES = [7, 30, 90];
const place = new Intl.DisplayNames("en", { type: "region" });

export default async function Page({ searchParams }: { searchParams: Promise<{ days?: string | string[] }> }) {
  await adminPage();
  const asked = Number((await searchParams).days), days = RANGES.includes(asked) ? asked : 30;
  const a = await getAnalytics(days);
  const sum = (key: "views" | "people" | "orders") => a.days.reduce((n, d) => n + d[key], 0);
  const money = Object.entries(a.sales.reduce<Record<string, number>>((all, s) => ({ ...all, [s.currency]: (all[s.currency] ?? 0) + s.amount }), {})).sort(([x], [y]) => Number(y === "INR") - Number(x === "INR") || Number(y === "USD") - Number(x === "USD"));
  const steps: [string, number][] = [["Course page views", sum("views")], ["Free enrolments", a.enrolled], ["Checkouts started", a.started], ["Paid orders", sum("orders")], ["Certificates issued", a.certificates], ["Sign-ins", a.signins]];
  const number = (n: number) => <span className="font-mono tabular-nums">{n.toLocaleString("en")}</span>;
  return (
    <>
      <PageHead title="Analytics" note="Revenue and traffic. Days start at midnight, India time.">
        {process.env.SHEET_URL ? <a className="btn btn-main" href={process.env.SHEET_URL} target="_blank" rel="noreferrer">Open the Google Sheet</a> : <Link className="btn" href="/admin/settings">Connect the Google Sheet</Link>}
      </PageHead>
      <nav aria-label="Date range" className="mb-6 flex pl-px pt-px">{RANGES.map((n) => <Link key={n} href={`/admin/analytics?days=${n}`} aria-current={n === days ? "true" : undefined} className="chip inline-flex items-center whitespace-nowrap px-3 aria-[current]:border-ink aria-[current]:bg-ink aria-[current]:text-canvas">Last {n} days</Link>)}</nav>

      <section className="panel mb-6 p-5">
        <h2 className="text-lg">Revenue</h2>
        {money.length === 0 ? <p className="mt-2 text-muted">No paid orders in these {days} days.</p> : <dl className="mt-3 flex flex-wrap gap-x-10 gap-y-4">{money.map(([currency, amount]) => <div key={currency} className="flex flex-col-reverse"><dt className="text-sm text-low">{currency}</dt><dd className="font-display text-[2rem] font-semibold leading-tight tracking-[-0.03em]">{format(amount, currency)}</dd></div>)}</dl>}
        <p className="mt-3 text-sm text-low">Each currency is counted on its own. Refunded and free orders are left out.</p>
      </section>

      <div className="mb-6 grid gap-6 xl:grid-cols-3">
        <DayChart title="Course page views" note={`Total for ${days} days`} days={a.days.map((d) => ({ day: d.day, n: d.views }))} />
        <DayChart title="New people" note={`Total for ${days} days`} days={a.days.map((d) => ({ day: d.day, n: d.people }))} />
        <DayChart title="Paid orders" note={`Total for ${days} days`} days={a.days.map((d) => ({ day: d.day, n: d.orders }))} />
      </div>
      <dl className="mb-10 grid grid-cols-2 gap-px border border-line bg-line md:grid-cols-3 xl:grid-cols-6">{steps.map(([label, n]) => <div key={label} className="flex flex-col-reverse justify-end bg-surface p-4"><dt className="text-sm text-muted">{label}</dt><dd className="font-display text-2xl font-semibold">{n.toLocaleString("en")}</dd></div>)}</dl>

      <div className="grid items-start gap-8 xl:grid-cols-2">
        <section><h2 className="mb-3 text-lg">Sales by product</h2><Table empty="No sales in this period." head={["Product", "Orders", "Amount"]} rows={a.sales.map((s) => ({ key: s.title + s.currency, cells: [s.title, number(s.orders), <span key="a" className="font-mono">{format(s.amount, s.currency)}</span>] }))} /></section>
        <section><h2 className="mb-3 text-lg">Views and enrolments by course</h2><Table empty="No views in this period." head={["Course", "Views", "Enrolled"]} rows={a.courses.map((c) => ({ key: c.title, cells: [c.title, number(c.views), number(c.enrolled)] }))} /></section>
        <section><h2 className="mb-3 text-lg">New people by country</h2><Table empty="Nobody new in this period." head={["Country", "People"]} rows={a.countries.map((c) => ({ key: c.country || "none", cells: [/^[A-Z]{2}$/.test(c.country) ? place.of(c.country) : "Unknown", number(c.people)] }))} /></section>
        <section><h2 className="mb-3 text-lg">Day by day</h2><details><summary className="btn btn-small">Show the numbers as a table</summary><div className="mt-4"><Table empty="" head={["Day", "Views", "New people", "Paid orders"]} rows={a.days.toReversed().map((d) => ({ key: d.day, cells: [<span key="d" className="font-mono text-low">{d.day}</span>, number(d.views), number(d.people), number(d.orders)] }))} /></div></details></section>
      </div>
    </>
  );
}
