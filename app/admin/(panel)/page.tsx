import Link from "next/link";
import { ActivityFeed } from "@/components/admin/activity-feed";
import { Status } from "@/components/ui";
import { getNumbers, listActivity } from "@/lib/events";
import { adminPage } from "@/lib/page-guard";
import { format } from "@/lib/pricing";
import { checks } from "@/lib/setup-checks";
import { sheetReady, sheetStatus } from "@/lib/sheet";

export default async function Page() {
  await adminPage();
  const [n, activity, sheet] = await Promise.all([getNumbers(), listActivity(), sheetStatus()]);
  const missing = checks().filter((c) => !c.ok && !c.optional).length;
  const most = Math.max(1, ...n.viewed.map((v) => v.views));
  const cards: [string, string, string][] = [
    ["People", n.users.toLocaleString("en"), `${n.newUsers} joined in the last 7 days`],
    ["Signed in today", n.loginsToday.toLocaleString("en"), "Since midnight, India time"],
    ["Enrolments", n.enrolments.toLocaleString("en"), `${n.learners} ${n.learners === 1 ? "person" : "people"}, ${n.lessonsDone} lessons finished`],
    ["Revenue in rupees", format(n.inr, "INR"), `${n.orders} paid ${n.orders === 1 ? "order" : "orders"} in every currency`],
    ["Revenue in dollars", format(n.usd, "USD"), n.other.length ? `Also ${n.other.map((o) => format(o.amount, o.currency)).join(", ")}` : "No other currencies yet"],
  ];
  return (
    <>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-[1.9rem]">MortalByte Command Center</h1>
          <p className="mt-2">{!sheetReady() ? <Status doing="SHEET_CHECK" done="SHEET_NOT_CONNECTED" plain="The Google Sheet isn't connected" tone="warn" /> : sheet.problem ? <Status doing="SHEET_CHECK" done="SHEET_HELD_BACK" plain="The Google Sheet refused the last update" tone="warn" />
            : sheet.waiting ? <Status doing="SHEET_CHECK" done={`SHEET_${sheet.waiting}_WAITING`} plain={`${sheet.waiting} changes are waiting to go to the Google Sheet`} /> : <Status doing="SHEET_CHECK" done="SHEET_UP_TO_DATE" plain="The Google Sheet is up to date" tone="ok" />}</p></div>
        <div className="flex flex-wrap gap-3">{process.env.SHEET_URL && <a className="btn" href={process.env.SHEET_URL} target="_blank" rel="noreferrer">Open the Google Sheet</a>}<Link className="btn btn-main" href="/admin/products">Course studio</Link></div>
      </div>
      {(missing > 0 || sheet.problem) && (
        <div className="panel mb-6 flex flex-wrap items-center justify-between gap-3 border-warn/40 px-5 py-4">
          <p className="min-w-0 flex-1 basis-72">{missing > 0 && <>{missing} {missing === 1 ? "setting is" : "settings are"} missing, so some of the site won&apos;t work yet. </>}{sheet.problem}</p><Link href="/admin/settings" className="btn btn-small">Open settings</Link>
        </div>
      )}
      <dl className="mb-8 grid gap-px grid-cols-2 border border-line bg-line lg:grid-cols-5">
        {cards.map(([label, figure, note]) => <div key={label} className="flex flex-col bg-surface p-5 max-lg:last:col-span-2"><dt className="text-sm text-muted">{label}</dt><dd className="mt-1.5 font-display text-[2rem] font-semibold leading-none tracking-[-0.03em]">{figure}</dd><dd className="mt-2.5 text-[0.8rem] text-low">{note}</dd></div>)}
      </dl>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ActivityFeed initial={activity.map((a) => ({ ...a, at: new Date(a.at).toISOString() }))} />
        <section className="panel p-5">
          <h2 className="text-lg">Most viewed</h2>
          <p className="mb-5 mt-1 text-sm text-low">Course page views, last 30 days</p>
          {n.viewed.length === 0 ? <p className="text-muted">No views yet.</p> : (
            <ol className="grid gap-4">{n.viewed.map((v) => (
              <li key={v.title}><p className="mb-1.5 flex justify-between gap-4 text-[0.93rem]"><span className="min-w-0 truncate">{v.title}</span><span className="font-mono text-muted">{v.views}</span></p><div className="h-1 bg-white/10" aria-hidden="true"><div className="h-full bg-ink" style={{ width: `${(v.views / most) * 100}%` }} /></div></li>
            ))}</ol>
          )}
        </section>
      </div>
    </>
  );
}
