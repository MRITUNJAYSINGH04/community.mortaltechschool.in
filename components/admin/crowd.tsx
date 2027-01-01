/* Admin: countries and cities of visitors. */
import { Bars } from "@/components/admin/bars";
import { getCrowd } from "@/lib/reports";

const place = new Intl.DisplayNames("en", { type: "region" });
const country = (code: string) => (/^[A-Z]{2}$/.test(code) ? place.of(code)! : "Unknown");

/** The Visitors tab of Reports: which countries and cities people open the site from. */
export async function Crowd({ days }: { days: number }) {
  const { people, views, countries, cities, since } = await getCrowd(days), share = (n: number, all: number) => `${Math.round((n / Math.max(all, 1)) * 100)}%`, known = cities.reduce((n, c) => n + c.views, 0), first = countries.find((c) => c.country);
  const facts: [string, string][] = [["Page visits", views.toLocaleString("en-IN")], ["Visitors, counted once a day", people.toLocaleString("en-IN")], ["Most visits from", first ? country(first.country) : "Nobody yet"], ["Top city", cities[0]?.city ?? "Not known yet"]];
  return (
    <>
      <dl className="mb-6 grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-4">{facts.map(([label, value]) => <div key={label} className="flex min-w-0 flex-col-reverse justify-end bg-surface p-5"><dt className="mt-1 text-sm text-muted">{label}</dt><dd className="break-words font-display text-[1.6rem] font-semibold leading-tight tracking-[-0.02em]">{value}</dd></div>)}</dl>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Bars title="Countries" note={`Page visits in the last ${days} days`} empty="No visits yet." rows={countries.map((c) => ({ key: c.country || "none", name: country(c.country), n: c.views, extra: share(c.views, views) }))} />
        <Bars title="Cities" note={since ? `Page visits by city, counted since ${new Date(`${since}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}` : "Page visits by city"} empty="Cities are counted from now on. The first ones show up with your next visitors." rows={cities.map((c, i) => ({ key: `${c.city}${i}`, name: `${c.city}, ${country(c.country)}`, n: c.views, extra: share(c.views, known) }))} />
      </div>
      <p className="mt-4 text-sm text-low">The place comes from each visitor&apos;s internet connection, so a city can be a little off, and a VPN shows the VPN&apos;s city. Only the count is kept, not the IP address. Browsers that ask not to be tracked are not counted.</p>
    </>
  );
}
