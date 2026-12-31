import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { CertificatePreview } from "@/components/certificate-preview";
import { EnrolButton } from "@/components/checkout";
import { CurrencyPicker, PaymentMethods, Price } from "@/components/pricing-context";
import { SectionTabs } from "@/components/section-tabs";
import { Syllabus } from "@/components/syllabus";
import { Avatar, CheckItem, Cover, Instructor } from "@/components/ui";
import { levelName, plural, practiceHours, TRACK_NAMES, videoSeconds, type Product } from "@/lib/catalog";
import { getViewer } from "@/lib/http";
import { getCatalog } from "@/lib/region";
import { INSTRUCTOR, SITE } from "@/lib/site";
import { listOwned } from "@/lib/store";
import { duration } from "@/lib/time";

type Props = { params: Promise<{ slug: string }> };
const find = async ({ params }: Props) => {
  const { slug } = await params;
  return (await getCatalog()).find((p) => p.slug === slug);
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const product = await find(props);
  if (!product) return {};
  return { title: product.title, description: product.summary, alternates: { canonical: `/courses/${product.slug}` } };
}

/** People who already have it get a way in instead of a price. */
async function isOwned(slug: string): Promise<boolean> {
  const viewer = await getViewer().catch(() => null);
  return viewer ? listOwned(viewer).then((all) => all.some((p) => p.slug === slug), () => false) : false;
}

export default async function Page(props: Props) {
  const p = await find(props);
  if (!p) notFound();
  const owned = await isOwned(p.slug);
  const isCourse = p.kind === "course";
  const video = videoSeconds(p), hours = practiceHours(p);
  const sections = [
    { id: "overview", name: "Overview" },
    ...(p.modules.length ? [{ id: "syllabus", name: isCourse ? "Syllabus" : "What's inside" }] : []),
    ...(isCourse ? [{ id: "instructor", name: "Instructor" }, { id: "certificate", name: "Certificate" }] : []),
  ];
  const stats: [string, string][] = isCourse
    ? [
        [plural(p.modules.length, "module"), plural(p.lessons, "lesson")],
        [levelName(p.level), p.level === "Beginner" ? "No experience needed" : "Some experience helps"],
        video ? [duration(video), "of video"] : hours ? [`About ${hours} h`, "of practice"] : ["Your pace", "no deadlines"],
        ["Certificate", "anyone can check"],
      ]
    : [
        p.includes.length ? [plural(p.includes.length, "product"), "in one bundle"] : [plural(p.modules.length, "part"), plural(p.lessons, "item")],
        [levelName(p.level), p.level === "Beginner" ? "No experience needed" : "Some experience helps"],
        ["Instant", "opens when you pay"],
        ["One payment", "no subscription"],
      ];
  const about = { "@context": "https://schema.org", "@type": "Course", name: p.title, description: p.summary, url: `${SITE}/courses/${p.slug}`, provider: { "@type": "Organization", name: "Mortal Tech School", sameAs: SITE }, instructor: { "@type": "Person", name: INSTRUCTOR.name } };
  const action = (className: string) => owned ? <Link href={`/learn/${p.slug}`} className={`btn btn-main ${className}`}>{isCourse ? "Continue learning" : "Open"}</Link> : <EnrolButton product={p} className={className} />;

  return (
    <main className="overflow-x-clip">
      {isCourse && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(about).replaceAll("<", "\\u003c") }} />}
      <div className="wrap grid gap-x-14 lg:grid-cols-[minmax(0,1fr)_23.25rem] lg:grid-rows-[auto_1fr]">
        {/* The band behind the heading runs the full width of the window. */}
        <div className="relative min-w-0 pb-11 pt-9 before:absolute before:inset-y-0 before:-left-[100vw] before:-right-[100vw] before:border-b before:border-line before:bg-surface">
          <div className="relative">
            <p className="mb-5 text-sm text-low"><Link href="/#courses" className="hover:text-ink">Courses</Link> / {p.kind === "toolkit" ? "Toolkits" : p.kind === "bundle" ? "Bundles" : p.track ? TRACK_NAMES[p.track] : "Course"}</p>
            <h1 className="h1">{p.title}</h1>
            <p className="mb-7 mt-4 max-w-2xl text-lg text-muted">{p.summary}</p>
            <Instructor />
            {p.formerly && p.formerly !== p.title && <p className="mt-4 text-sm text-low">Previously sold as “{p.formerly}”.</p>}
            <dl className="mt-7 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
              {stats.map(([figure, label]) => <div key={figure} className="flex flex-col-reverse justify-end bg-canvas px-4 py-4 sm:px-5"><dt className="text-sm text-low">{label}</dt><dd className="font-display text-[1.05rem] font-bold">{figure}</dd></div>)}
            </dl>
          </div>
        </div>

        <aside className="relative z-20 pt-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:pb-16 lg:pt-9">
          <div className="overflow-hidden rounded-xl border border-line bg-raised shadow-[0_24px_60px_-30px_#000] lg:sticky lg:top-[5.75rem]">
            <Cover slug={p.slug} kind={p.kind} track={p.track} thumbnail={p.thumbnail} className="border-b border-line lg:[@media(max-height:760px)]:hidden" />
            <div className="p-6">
              {owned ? <p className="mb-4 font-semibold">You have this {p.kind}.</p> : <div className="mb-4 flex items-center justify-between gap-4"><Price product={p} className="text-[2.1rem] font-bold leading-none" /><CurrencyPicker /></div>}
              {action("mb-3 w-full")}
              {!owned && p.ready && <PaymentMethods />}
              <h2 className="mt-5 border-t border-line pt-5 text-base">What&apos;s included</h2>
              <ul className="mt-3 grid gap-2.5 text-[0.92rem]">{included(p).map((item) => <CheckItem key={item}>{item}</CheckItem>)}</ul>
              {isCourse && p.lessonsReady > 0 && p.lessonsReady < p.lessons && <p className="mt-4 border-l-2 border-warn pl-3 text-sm text-muted">{p.lessonsReady} of {p.lessons} lessons are available today. We&apos;re still adding the rest.</p>}
            </div>
          </div>
        </aside>

        <div className="min-w-0 pb-16 pt-2 max-lg:pt-6">
          {sections.length > 1 && <SectionTabs sections={sections} />}
          <Part id="overview" title={isCourse ? "What you'll learn" : "What it's for"}>
            {p.outcomes.length > 0 && <ul className="panel grid gap-x-8 gap-y-4 p-6 sm:grid-cols-2">{p.outcomes.map((o) => <CheckItem key={o}>{o}</CheckItem>)}</ul>}
            {p.includes.length > 0 && <><h2 className="mb-5 mt-12 text-[1.6rem]">What&apos;s in the bundle</h2><ul className="panel divide-y divide-line">{p.includes.map((i) => <li key={i.slug}><Link className="block px-6 py-4 font-semibold hover:bg-raised" href={`/courses/${i.slug}`}>{i.title}</Link></li>)}</ul></>}
            {p.tools.length > 0 && <><h2 className="mb-5 mt-12 text-[1.6rem]">{isCourse ? "Tools you'll use" : "Tools covered"}</h2><ul className="flex flex-wrap gap-2.5">{p.tools.map((t) => <li key={t} className="rounded-lg border border-line bg-surface px-3.5 py-2 font-mono text-sm">{t}</li>)}</ul></>}
            {p.needs.length > 0 && <><h2 className="mb-4 mt-12 text-[1.6rem]">What you need</h2><ul className="list-disc pl-5 text-muted marker:text-low">{p.needs.map((n) => <li key={n} className="py-1">{n}</li>)}</ul></>}
          </Part>
          {p.modules.length > 0 && <Part id="syllabus" title={isCourse ? "Syllabus" : "What's inside"}><Syllabus product={p} /></Part>}
          {isCourse && (
            <>
              <Part id="instructor" title="Your instructor">
                <div className="panel flex flex-col gap-5 p-6 sm:flex-row">
                  <Avatar large />
                  <div><h3 className="text-xl">{INSTRUCTOR.name}</h3><p className="text-sm text-low">{INSTRUCTOR.role}</p><p className="mt-3 text-muted">{INSTRUCTOR.bio}</p><a className="link mt-3 inline-block text-sm" href={INSTRUCTOR.instagram}>Instagram</a></div>
                </div>
              </Part>
              <section id="certificate" className="pt-14"><CertificatePreview title={p.title} lessons={p.lessons} heading="text-[1.6rem]" /></section>
            </>
          )}
        </div>
      </div>
      <div className="sticky bottom-0 z-20 flex items-center justify-between gap-4 border-t border-edge bg-raised px-5 py-3 lg:hidden">
        {owned ? <span className="font-semibold max-sm:hidden">You have this {p.kind}.</span> : <Price product={p} className="text-xl font-semibold" />}{action(owned ? "max-sm:w-full" : "")}
      </div>
    </main>
  );
}

const Part = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => <section id={id} className="scroll-mt-20 pt-12"><h2 className="mb-5 text-[1.6rem]">{title}</h2>{children}</section>;

/** Only lists what the product really has. */
function included(p: Product): string[] {
  const files = p.files > 0 ? [plural(p.files, "downloadable file")] : [];
  return p.kind === "course"
    ? [plural(p.lessons, "video lesson"), ...files, "Notes and progress on any device", "Certificate with its own check page", "No expiry date"]
    : [...(p.includes.length ? [`All ${p.includes.length} products listed below`] : [plural(p.lessons, "item")]), ...files, "Opens on any device", "No expiry date"];
}
