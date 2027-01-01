import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CertificateActions } from "@/components/certificate-actions";
import { SignOut } from "@/components/sign-out";
import { Cover, Icon, Instructor, Progress } from "@/components/ui";
import { kindName, lessonsToPass, percentDone, plural } from "@/lib/catalog";
import { getContent } from "@/lib/content";
import { getViewer } from "@/lib/http";
import { decimals, format } from "@/lib/pricing";
import { contact } from "@/lib/phone";
import { accountOf, hasAccount, type Viewer } from "@/lib/session";
import { AddPurchase } from "@/components/add-purchase";
import type { SiteContent } from "@/lib/site-content";
import { HOST } from "@/lib/site-url";
import { addressOf, numberOf } from "@/lib/certificate-path";
import { getStudy, listOwned, type OwnedCourse, type Study } from "@/lib/store";
import { streak } from "@/lib/streak";
import { getUser } from "@/lib/users";
import { indianMonth } from "@/lib/time";

export const metadata: Metadata = { title: "My learning", robots: { index: false } };

export default async function Page() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  return (
    <main className="wrap min-h-[70vh] py-12">
      <Suspense fallback={<div role="status" aria-label="Loading your learning" className="grid gap-5"><div className="skeleton h-12 max-w-md" /><div className="skeleton h-24" /><div className="grid gap-5 lg:grid-cols-2">{[1, 2].map((i) => <div key={i} className="skeleton h-72" />)}</div></div>}><Vault viewer={viewer} /></Suspense>
    </main>
  );
}

async function Vault({ viewer }: { viewer: Viewer }) {
  // A session that came from a purchase hasn't proved the email is theirs, so it never sees that person's name, history or totals.
  const signedIn = hasAccount(viewer), account = accountOf(viewer);
  const [{ instructor }, courses, user, study] = await Promise.all([getContent(), listOwned(viewer), signedIn ? getUser(viewer.email).catch(() => undefined) : undefined, signedIn ? getStudy(viewer).catch(() => undefined) : undefined]);
  const learning = courses.filter((c) => c.kind === "course"), vault = courses.filter((c) => c.kind !== "course");
  const guides = learning.filter((c) => c.guides.length > 0);
  const first = user?.name.split(" ")[0];
  return (
    <>
      <div className="build mb-9 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="h1">{first ? `Hello, ${first}` : "My learning"}</h1><p className="mt-1.5 break-all text-muted">{contact(viewer.email)}</p></div>
        <SignOut url="/api/auth/logout" to="/" />
      </div>
      {!signedIn && <p className="panel mb-8 px-5 py-4 text-muted">You&apos;re signed in from your purchase, so only that order shows here. <Link className="link text-ink" href="/login?new=1">Create an account</Link> with the same email in this browser to open it on any device.</p>}
      {study && <Stats study={study} />}
      {!courses.length ? (
        <div className="panel px-6 py-14 text-center">
          <p className="font-display text-xl font-semibold">Pick your first course</p>
          <p className="mx-auto mt-2 max-w-md text-muted">There&apos;s nothing in this account yet. If you bought with a different email, sign in with that.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3"><Link className="btn btn-main" href="/courses">See the courses</Link><Link className="btn" href="/login">Use another email</Link></div>
        </div>
      ) : (
        <div className="grid gap-14">
          {learning.length > 0 && <section><h2 className="mb-5 text-2xl">Courses</h2><ul className="build grid gap-6 lg:grid-cols-2">{learning.map((c) => <li key={c.id} className="flex"><Learning course={c} who={instructor} /></li>)}</ul></section>}
          {learning.length > 0 && <section id="certificates"><h2 className="mb-5 text-2xl">Certificates</h2><ul className="build grid gap-px border border-line bg-line">{learning.map((c) => <CertificateRow key={c.id} course={c} />)}</ul></section>}
          {(vault.length > 0 || guides.length > 0) && (
            <section>
              <h2 className="mb-5 text-2xl">PDFs and downloads</h2>
              {vault.length > 0 && <ul className="build mb-6 border border-line bg-surface">{vault.map((c) => <VaultRow key={c.id} course={c} />)}</ul>}
              {guides.length > 0 && <div className="border border-line bg-surface">{guides.map((c) => (
                <details key={c.id} className="border-line [&+details]:border-t">
                  <summary className="flex min-h-16 items-center gap-4 px-5 py-3 transition-colors hover:bg-raised"><Icon name="file" className="size-5 text-low" /><span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{c.title}</span><span className="block text-sm text-low">{plural(c.guides.length, "study guide")} in PDF</span></span><Icon name="chevron" className="chevron size-[18px]" /></summary>
                  <ul className="border-t border-line pb-2">{c.guides.map((g) => <li key={g.id} className="flex items-center gap-4 py-2 pl-14 pr-5"><span className="min-w-0 flex-1 text-[0.95rem] text-muted">{g.title}</span><a className="btn btn-small" href={`/api/guides/${g.id}`}>Download<span className="sr-only"> the study guide for {g.title}</span></a></li>)}</ul>
                </details>
              ))}</div>}
              {study && study.downloads.length > 0 && <p className="mt-4 text-sm text-low">Last downloaded: {study.downloads[0]!.title}, {day(study.downloads[0]!.at)}.</p>}
            </section>
          )}
          {study && study.orders.length > 0 && <Orders orders={study.orders} />}
        </div>
      )}
      {account && <AddPurchase />}
    </>
  );
}

const day = (at: Date | string) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

function Stats({ study }: { study: Study }) {
  const run = streak(study.days, study.today);
  const hours = study.seconds / 3600;
  const items: [string, string][] = [
    [run.current ? plural(run.current, "day") : "0 days", run.best > run.current ? `streak, best is ${run.best}` : "learning streak"],
    [hours >= 1 ? `${hours.toFixed(1)} h` : `${Math.round(study.seconds / 60)} min`, "of video finished"],
    [String(study.lessons), study.lessons === 1 ? "lesson finished" : "lessons finished"],
    [String(study.modules), study.modules === 1 ? "module finished" : "modules finished"],
  ];
  return <dl className="build mb-12 grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-4">{items.map(([figure, label]) => <div key={label} className="flex flex-col-reverse justify-end bg-canvas px-5 py-4"><dt className="text-sm text-low">{label}</dt><dd className="font-display text-2xl font-semibold tracking-[-0.02em]">{figure}</dd></div>)}</dl>;
}

function Learning({ course: c, who }: { course: OwnedCourse; who: SiteContent["instructor"] }) {
  const complete = c.lessons > 0 && c.done >= c.lessons, percent = percentDone(c.done, c.lessons), at = c.last ?? c.next;
  return (
    <article className="card flex w-full flex-col">
      <Cover slug={c.slug} kind={c.kind} track={c.track} thumbnail={c.thumbnail} className="h-44 w-full !aspect-auto border-b border-line object-cover" />
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-5">
        <h3 className="text-[1.2rem] leading-snug">{c.title}</h3>
        <div className="max-sm:hidden"><Instructor who={who} /></div>
        {c.lessons > 0 && <div><p className="mb-2 flex justify-between text-sm text-muted"><span>{c.done} of {plural(c.lessons, "lesson")}</span><span className="font-mono">{percent}%</span></p><Progress done={c.done} total={c.lessons} label={`Progress in ${c.title}`} /></div>}
        {!complete && at && <p className="text-sm text-muted">{c.last ? "You were on" : "First up"}: <span className="text-ink">{at}</span></p>}
        <Link href={`/learn/${c.slug}`} className={`btn mt-auto self-start ${complete ? "" : "btn-main"}`}>{complete ? "Review the course" : c.last || c.done ? "Resume learning" : "Start learning"}<span className="sr-only">: {c.title}</span></Link>
      </div>
    </article>
  );
}

function CertificateRow({ course: c }: { course: OwnedCourse }) {
  const toGo = Math.max(0, lessonsToPass(c.lessons, c.passPercent) - c.done), issued = c.certificate && new Date(c.certificate.at);
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-4 bg-surface p-5">
      <Icon name={c.certificate || !toGo ? "award" : "lock"} className={`size-7 ${c.certificate || !toGo ? "text-gold" : "text-low"}`} />
      <div className="min-w-0 flex-1 basis-64">
        <h3 className={`text-[1.05rem] leading-snug ${c.certificate || !toGo ? "" : "text-muted"}`}>{c.title}</h3>
        <p className="mt-0.5 text-sm text-low">{c.certificate ? <><Link className="link font-mono" href={`/${c.certificate.path}`}>{numberOf(c.certificate.id)}</Link>, issued {day(c.certificate.at)}</>
          : !c.lessons ? "Opens once the course has lessons" : toGo ? `Complete ${plural(toGo, "more lesson")} (${Math.ceil((toGo / c.lessons) * 100)}% remaining)` : "You've earned this one. Enter your name to get it."}</p>
      </div>
      {c.certificate ? <CertificateActions small id={c.certificate.id} title={c.title} {...indianMonth(issued!)} url={`https://${addressOf(c.certificate.path, c.certificate.own, HOST)}`} />
        : !toGo && c.lessons > 0 ? <Link className="btn btn-small btn-main" href={`/learn/${c.slug}`}>Get your certificate</Link> : null}
    </li>
  );
}

const VaultRow = ({ course: c }: { course: OwnedCourse }) => (
  <li className="relative flex flex-wrap items-center gap-x-5 gap-y-3 border-line p-4 transition-colors hover:bg-raised [&+li]:border-t">
    <Cover slug={c.slug} kind={c.kind} track={c.track} thumbnail={c.thumbnail} className="max-w-32 border border-line max-sm:hidden" />
    <span className="min-w-0 flex-1 basis-56"><span className="block font-display text-lg font-semibold leading-snug">{c.title}</span><span className="mt-0.5 block text-sm text-low">{kindName(c)}{c.files > 0 && `, ${plural(c.files, "item")}`}</span></span>
    <Link href={`/learn/${c.slug}`} className="btn btn-small btn-main after:absolute after:inset-0">Open<span className="sr-only"> {c.title}</span></Link>
  </li>
);

const Orders = ({ orders }: { orders: Study["orders"] }) => (
  <section>
    <h2 className="mb-5 text-2xl">Orders and receipts</h2>
    <div className="overflow-x-auto border border-line bg-surface"><table className="w-full min-w-[34rem] text-left text-[0.92rem]">
      <thead className="text-low"><tr>{["Item", "Date", "Amount", "Order ID"].map((h) => <th key={h} className="px-5 py-3 font-medium">{h}</th>)}</tr></thead>
      <tbody>{orders.map((o) => <tr key={o.id} className="border-t border-line"><td className="px-5 py-3">{o.title}</td><td className="whitespace-nowrap px-5 py-3 text-muted">{day(o.at)}</td><td className="whitespace-nowrap px-5 py-3 font-mono">{o.amount > 0 ? format(o.amount / 10 ** decimals(o.currency), o.currency) : "Free"}{o.status === "refunded" && <span className="text-warn"> refunded</span>}</td><td className="px-5 py-3 font-mono text-low">{o.id}</td></tr>)}</tbody>
    </table></div>
  </section>
);
