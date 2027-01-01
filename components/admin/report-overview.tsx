/* Admin: the overview tab of Reports. */
import { DayChart } from "@/components/admin/day-chart";
import { Table } from "@/components/admin/table";
import { getAnalytics } from "@/lib/events";
import { getAudience } from "@/lib/reports";
import { format } from "@/lib/pricing";

const place = new Intl.DisplayNames("en", { type: "region" });

/** The Overview tab of Reports. */
export async function ReportOverview({ days }: { days: number }) {
  const [a, audience] = await Promise.all([getAnalytics(days), getAudience()]);
  const sum = (key: "views" | "people" | "orders") => a.days.reduce((n, d) => n + d[key], 0);
  const money = Object.entries(a.sales.reduce<Record<string, number>>((all, s) => ({ ...all, [s.currency]: (all[s.currency] ?? 0) + s.amount }), {})).sort(([x], [y]) => Number(y === "INR") - Number(x === "INR") || Number(y === "USD") - Number(x === "USD"));
  const steps: [string, number][] = [["Course page views", sum("views")], ["Free enrolments", a.enrolled], ["Checkouts started", a.started], ["Paid orders", sum("orders")], ["Certificates issued", a.certificates], ["Sign-ins", a.signins]];
  const number = (n: number) => <span className="font-mono tabular-nums">{n.toLocaleString("en")}</span>;
  return (
    <>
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
        <section><h2 className="mb-3 text-lg">What your learners do</h2><Table empty="Nobody has an account yet." head={["Student or working", "Where", "People"]} rows={audience.map((g) => ({ key: g.words.join(), cells: [g.words[0] || "Not answered yet", g.words[1], number(g.n)] }))} /><p className="mt-2 text-sm text-low">Everyone so far, not only these {days} days.</p></section>
        <section><h2 className="mb-3 text-lg">Day by day</h2><details><summary className="btn btn-small">Show the numbers as a table</summary><div className="mt-4"><Table empty="" head={["Day", "Views", "New people", "Paid orders"]} rows={a.days.toReversed().map((d) => ({ key: d.day, cells: [<span key="d" className="font-mono text-low">{d.day}</span>, number(d.views), number(d.people), number(d.orders)] }))} /></div></details></section>
      </div>
    </>
  );
}
