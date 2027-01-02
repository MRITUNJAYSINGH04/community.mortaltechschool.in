/* The admin Dashboard: sign-ups, buyers, revenue, visits, and what is happening right now. */
import Link from "next/link";
import { ActivityFeed } from "@/components/admin/activity-feed";
import { Bars } from "@/components/admin/bars";
import { Range, rangeFrom } from "@/components/admin/range";
import { Stat } from "@/components/admin/stat";
import { WorkGraph } from "@/components/admin/work-graph";
import { listActivity } from "@/lib/events";
import { adminPage } from "@/lib/page-guard";
import { getBoard, getWork, type BoardDay } from "@/lib/reports";
import { allows } from "@/lib/sections";
import { checks } from "@/lib/setup-checks";
import { listAllProducts } from "@/lib/store";

const place = new Intl.DisplayNames("en", { type: "region" });
type Search = Promise<{ days?: string | string[]; closed?: string | string[] }>;

export default async function Page({ searchParams }: { searchParams: Search }) {
  const admin = await adminPage("any"), length = await rangeFrom(searchParams), { closed } = await searchParams;
  const sales = allows(admin, "sales"), people = allows(admin, "people");
  const [board, work, products, activity] = await Promise.all([getBoard(length), getWork(), listAllProducts(), people ? listActivity(sales) : []]);
  const now = board.days.slice(length), before = board.days.slice(0, length);
  const sum = (list: BoardDay[], key: Exclude<keyof BoardDay, "day">) => list.reduce((n, d) => n + d[key], 0), line = (key: Exclude<keyof BoardDay, "day">) => now.map((d) => ({ day: d.day, n: d[key] }));
  const missing = admin.owner ? (await checks()).filter((c) => !c.ok && !c.optional).length : 0;
  const ready = products.filter((p) => p.published && !p.waitlist && p.price.INR > 0).length;
  const actions = ([["/admin/products/new", "Create a payment page", "courses"], ["/admin/courses", "Add a lesson", "courses"], ["/admin/social", "Post to social media", "social"], ["/admin/inbox", "Read mail", "inbox"]] as const).filter(([, , section]) => allows(admin, section));
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-[1.9rem]">Dashboard</h1><p className="mt-1.5 text-muted">Last {length} days, next to the {length} before. {ready} {ready === 1 ? "product is" : "products are"} on sale.</p></div>
        <Range path="/admin" days={length} />
      </div>
      {closed && <p role="alert" className="mb-6 border-l-2 border-warn pl-3">You can&apos;t open that part. Ask the owner to give you access.</p>}
      {missing > 0 && <div className="panel mb-6 flex flex-wrap items-center justify-between gap-3 px-5 py-4"><p className="min-w-0 flex-1 basis-72">{missing} {missing === 1 ? "setting is" : "settings are"} missing, so some of the site won&apos;t work yet.</p><Link href="/admin/settings" className="btn btn-small">Open settings</Link></div>}
      <div className={`mb-6 grid gap-px border border-line bg-line grid-cols-2 ${sales ? "xl:grid-cols-4" : ""}`}>
        <Stat label="Sign-ups" now={sum(now, "signups")} before={sum(before, "signups")} days={line("signups")} />
        {sales && <Stat label="Paid users" now={board.buyers[0]} before={board.buyers[1]} days={line("buyers")} />}
        {sales && <Stat label="Revenue" money now={sum(now, "revenue")} before={sum(before, "revenue")} days={line("revenue")} note={board.converted ? "Includes other currencies at today's rate" : undefined} />}
        <Stat label="Page visits" now={sum(now, "views")} before={sum(before, "views")} days={line("views")} />
      </div>
      {actions.length > 0 && <div className="btn-row mb-6 flex flex-wrap gap-3">{actions.map(([href, label], i) => <Link key={href} href={href} className={`btn ${i === 0 ? "btn-main" : ""}`}>{label}</Link>)}{sales && <Link href="/admin/reports" className="btn">View reports</Link>}</div>}
      <WorkGraph days={work} today={board.days.at(-1)!.day} />
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-3">
        <Bars title="Where visits come from" note="Page visits by source" empty="No visits yet." rows={board.sources.map((s) => ({ key: s.source, name: s.source === "direct" ? "Typed in or unknown" : s.source, n: s.views, extra: sales && s.orders ? `${s.orders} ${s.orders === 1 ? "sale" : "sales"}` : undefined }))} />
        <Bars title="Most opened pages" note="Page visits by page" empty="No visits yet." rows={board.pages.map((p) => ({ key: p.path, name: p.path === "/" ? "Home" : p.path, n: p.views }))} />
        <Bars title="Countries" note="Page visits by country" empty="No visits yet." rows={board.countries.map((c) => ({ key: c.country || "none", name: /^[A-Z]{2}$/.test(c.country) ? place.of(c.country)! : "Unknown", n: c.views }))} />
      </div>
      {people && <div className="mt-6"><ActivityFeed initial={activity.map((a) => ({ ...a, at: new Date(a.at).toISOString() }))} /></div>}
    </>
  );
}
