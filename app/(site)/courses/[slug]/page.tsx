/* A course or product page: what it teaches, its lessons, its price and the Enrol button. The admin decides which parts show. */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { titled, ToolList } from "@/components/tool-list";
import { toolNamed } from "@/lib/tools";
import { CertificatePreview } from "@/components/certificate-preview";
import { EnrolButton } from "@/components/checkout";
import { UnderButton, Price } from "@/components/pricing-context";
import { SectionTabs } from "@/components/section-tabs";
import { Syllabus } from "@/components/syllabus";
import { TrackView } from "@/components/track-view";
import { Avatar, CheckItem, Instructor, Status } from "@/components/ui";
import { access, coloured, Gallery, Hero, Joined, More, Skills } from "@/components/product-parts";
import { isFree, isPreorder, kindName, levelName, plural, practiceHours, shows, TRACK_NAMES, videoSeconds, type Product } from "@/lib/catalog";
import { getContent } from "@/lib/content";
import { shareCard } from "@/lib/share";
import { getViewer } from "@/lib/http";
import { bumpOf, getCatalog, movedTo } from "@/lib/region";
import { getReviews } from "@/lib/reviews";
import { Reviews } from "@/components/reviews";
import { Faq } from "@/components/faq";
import { Markdown } from "@/components/markdown";
import { SITE } from "@/lib/site-url";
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
  return { title: product.title, description: product.summary, alternates: { canonical: `/courses/${product.slug}` }, openGraph: shareCard(product.title, product.summary, `/courses/${product.slug}`, product.thumbnail) };
}

/** People who already have it get a way in instead of a price. */
async function isOwned(slug: string): Promise<boolean> {
  const viewer = await getViewer().catch(() => null);
  return viewer ? listOwned(viewer).then((all) => all.some((p) => p.slug === slug), () => false) : false;
}

export default async function Page(props: Props) {
  const [p, { instructor, links, certificate }] = await Promise.all([find(props), getContent()]);
  if (!p) {
    const now = await movedTo((await props.params).slug);
    return now ? redirect(`/courses/${now}`) : notFound();
  }
  const [reviews, owned, bump, all] = await Promise.all([shows(p, "reviews") ? getReviews(p.id) : [], isOwned(p.slug), bumpOf(p), getCatalog()]);
  const more = shows(p, "more") ? all.filter((m) => p.page.more?.includes(m.id) && m.id !== p.id) : [], faq = shows(p, "faq") ? p.page.faq ?? [] : [], certified = p.kind === "course" && !p.page.noCertificate;
  const isCourse = p.kind === "course";
  const video = videoSeconds(p), hours = practiceHours(p);
  const sections = [
    { id: "overview", name: "Overview" },
    ...(p.modules.length ? [{ id: "syllabus", name: isCourse ? "Syllabus" : "What's inside" }] : []),
    ...(shows(p, "gallery") && p.page.gallery?.length ? [{ id: "gallery", name: "Gallery" }] : []),
    ...(isCourse && shows(p, "about") ? [{ id: "instructor", name: "Instructor" }] : []),
    ...(certified ? [{ id: "certificate", name: "Certificate" }] : []),
    ...(faq.length ? [{ id: "faq", name: "Questions" }] : []),
    ...(reviews.length ? [{ id: "reviews", name: "Reviews" }] : []),
  ];
  const stats: [string, string][] = isCourse
    ? [
        [plural(p.modules.length, "module"), plural(p.lessons, "lesson")],
        [levelName(p.level), p.level === "Beginner" ? "No experience needed" : "Some experience helps"],
        video ? [duration(video), "of video"] : hours && !p.waitlist ? [`About ${hours} h`, "of practice"] : ["Your pace", "no deadlines"],
        certified ? ["Certificate", "anyone can check"] : p.page.days ? [plural(p.page.days, "day"), "of access"] : ["Lifetime", "access"],
      ]
    : [
        p.includes.length ? [plural(p.includes.length, "product"), "in one bundle"] : [plural(p.modules.length, "part"), plural(p.lessons, "item")],
        [levelName(p.level), p.level === "Beginner" ? "No experience needed" : "Some experience helps"],
        ["Instant", isFree(p) ? "opens in one click" : "opens when you pay"],
        isFree(p) ? ["Free", "nothing to pay"] : ["One payment", "no subscription"],
      ];
  const about = { "@context": "https://schema.org", "@type": "Course", name: p.title, description: p.summary, url: `${SITE}/courses/${p.slug}`, provider: { "@type": "Organization", name: "Mortal Tech School", sameAs: SITE }, instructor: { "@type": "Person", name: instructor.name } };
  const action = (className: string) => owned ? <Link href={`/learn/${p.slug}`} className={`btn btn-main ${className}`}>{isCourse ? "Continue learning" : "Open"}</Link> : <EnrolButton product={p} bump={bump} label={p.page.button || undefined} className={className} />;

  return (
    <main className="overflow-x-clip" style={coloured(p)}>
      <TrackView slug={p.slug} />
      {isCourse && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(about).replaceAll("<", "\\u003c") }} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- the address can be on any host */}
      {p.page.header && <img src={p.page.header} alt="" className="max-h-[22rem] w-full border-b border-line object-cover" />}
      <div className="wrap grid gap-x-14 lg:grid-cols-[minmax(0,1fr)_23.25rem] lg:grid-rows-[auto_1fr]">
        {/* The band behind the heading runs the full width of the window. */}
        <div className="relative min-w-0 pb-7 pt-6 sm:pb-11 sm:pt-9 before:absolute before:inset-y-0 before:-left-[100vw] before:-right-[100vw] before:border-b before:border-line before:bg-surface">
          <div className="build relative">
            <p className="mb-5 text-sm text-low"><Link href={isCourse ? "/courses" : "/products"} className="hover:text-ink">{isCourse ? "Courses" : "Products"}</Link> / {p.kind === "course" && p.track ? TRACK_NAMES[p.track] : kindName(p)}</p>
            <h1 className="h1">{p.title}</h1>
            <p className="mb-5 mt-4 max-w-2xl sm:mb-7 text-lg text-muted">{p.summary}</p>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-3"><Instructor who={instructor} /><Readiness product={p} /><Joined p={p} /></div>
            {p.formerly && p.formerly !== p.title && <p className="mt-4 text-sm text-low">Previously sold as “{p.formerly}”.</p>}
            {shows(p, "highlights") && <dl className="mt-7 grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-4">
              {stats.map(([figure, label]) => <div key={figure} className="flex flex-col-reverse justify-end bg-canvas px-4 py-4 sm:px-5"><dt className="text-sm text-low">{label}</dt><dd className="font-display text-[1.05rem] font-semibold">{figure}</dd></div>)}
            </dl>}
          </div>
        </div>

        <aside className="relative z-20 pt-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:pb-16 lg:pt-9">
          <div className="overflow-hidden rounded-md border border-line bg-raised lg:sticky lg:top-[5.75rem]">
            <Hero p={p} className={`border-b border-line ${p.page.video ? "" : "max-lg:max-h-72 lg:[@media(max-height:760px)]:hidden"}`} />
            <div className="build p-5 sm:p-6">
              {owned ? <p className="mb-4 font-semibold">You have this {p.kind}.</p> : p.waitlist ? <p className="mb-4"><strong className="block font-display text-xl font-semibold">Planned, not open yet</strong><span className="mt-1.5 block text-sm text-muted">There&apos;s no price or date so far. Join the waitlist and we&apos;ll write once, when it opens.</span></p> : <p className="mb-4"><Price product={p} className="text-[2.1rem] font-bold leading-none" /></p>}
              {action("mb-3 w-full")}
              {!owned && (p.ready || isPreorder(p)) && !isFree(p) && <UnderButton product={p} />}
              {shows(p, "highlights") && <><h2 className="mt-5 border-t border-line pt-5 text-base">{p.waitlist ? "What’s planned" : "What’s included"}</h2>
              <ul className="mt-3 grid gap-2.5 text-[0.92rem]">{included(p).map((item) => <CheckItem key={item}>{item}</CheckItem>)}</ul></>}
              {isCourse && !p.waitlist && p.lessonsReady > 0 && p.lessonsReady < p.lessons && <p className="mt-4 border-l-2 border-warn pl-3 text-sm text-muted">{p.lessonsReady} of {p.lessons} lessons are available today. We&apos;re still adding the rest.</p>}
            </div>
          </div>
        </aside>

        <div className="min-w-0 pb-16 pt-2 max-lg:pt-6">
          {sections.length > 1 && <SectionTabs sections={sections} />}
          <Part id="overview" title={!shows(p, "benefits") ? "Overview" : isCourse ? "What you'll learn" : "What it's for"}>
            {shows(p, "benefits") && p.outcomes.length > 0 && <ToolList tools={p.outcomes.map(titled)} />}
            {p.page.body && <div className="mt-9"><Markdown text={p.page.body} /></div>}
            {p.includes.length > 0 && <><h2 className="mb-5 mt-12 text-[1.6rem]">What&apos;s in the bundle</h2><ul className="panel divide-y divide-line">{p.includes.map((i) => <li key={i.slug}>{i.open ? <Link className="block px-6 py-4 font-semibold hover:bg-raised" href={`/courses/${i.slug}`}>{i.title}</Link> : <span className="block px-6 py-4 font-semibold">{i.title}</span>}</li>)}</ul></>}
            {shows(p, "tools") && p.tools.length > 0 && <><h2 className="mb-5 mt-12 text-[1.6rem]">{isCourse ? "Tools you'll use" : "Tools covered"}</h2><ToolList tools={p.tools.map((name) => { const tool = toolNamed(name); return !tool ? { name } : owned ? tool : { name, about: tool.about }; })} />{!owned && !p.waitlist && <p className="mt-3 text-sm text-low">The official link and a guide for each tool open when you join.</p>}</>}
            <Skills p={p} />
            {p.needs.length > 0 && <><h2 className="mb-4 mt-12 text-[1.6rem]">What you need</h2><ul className="list-disc pl-5 text-muted marker:text-low">{p.needs.map((n) => <li key={n} className="py-1">{n}</li>)}</ul></>}
          </Part>
          {p.modules.length > 0 && <Part id="syllabus" title={p.waitlist ? "Planned syllabus" : isCourse ? "Syllabus" : "What's inside"}><Syllabus product={p} /></Part>}
          {shows(p, "gallery") && p.page.gallery && p.page.gallery.length > 0 && <Part id="gallery" title="See what's inside"><Gallery p={p} /></Part>}
          {isCourse && (
            <>
              {shows(p, "about") && <Part id="instructor" title="Your instructor">
                <div className="panel flex flex-col gap-5 p-5 sm:flex-row sm:p-6">
                  <Avatar who={instructor} large />
                  <div><h3 className="text-xl">{instructor.name}</h3><p className="text-sm text-low">{instructor.role}</p><p className="mt-3 text-muted">{instructor.bio}</p>{links.founder && <a className="link tap text-sm lg:mt-3 lg:inline-block" href={links.founder}>Instagram</a>}</div>
                </div>
              </Part>}
              {certified && <section id="certificate" className="pt-14"><CertificatePreview title={p.title} slug={p.slug} percent={p.passPercent} words={certificate} heading="text-[1.6rem]" /></section>}
            </>
          )}
          {faq.length > 0 && <Part id="faq" title="Questions and answers"><Faq items={faq} /></Part>}
        </div>
      </div>
      {reviews.length > 0 && <div className="wrap pb-16"><Part id="reviews" title="What learners say"><Reviews reviews={reviews} /></Part></div>}
      {more.length > 0 && <div className="wrap pb-16"><Part id="more" title="You may also like"><More items={more} /></Part></div>}
      <div className="sticky bottom-0 z-20 flex items-center justify-between gap-4 border-t border-edge bg-raised px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 short:py-1.5 lg:hidden">
        {owned ? <span className="font-semibold max-sm:hidden">You have this {p.kind}.</span> : p.waitlist ? <span className="font-semibold">Planned</span> : <Price product={p} className="text-xl font-semibold" />}{action(owned ? "max-sm:w-full" : "")}
      </div>
    </main>
  );
}

const Part = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => <section id={id} className="scroll-mt-20 pt-10 sm:pt-12"><h2 className="mb-5 text-[1.6rem]">{title}</h2>{children}</section>;

/** Says how much of a course is really there today. */
function Readiness({ product: p }: { product: Product }) {
  if (p.kind !== "course") return p.ready ? <Status tone="ok">Ready to open</Status> : null;
  if (p.waitlist) return <Status tone="agents">Planned, not open yet</Status>;
  if (p.lessonsReady === p.lessons && p.lessons > 0) return <Status tone="ok">Every lesson is ready</Status>;
  if (isPreorder(p)) return <Status tone="ai">Pre-order: lessons are being added</Status>;
  return <Status>{p.lessonsReady ? `${p.lessonsReady} of ${p.lessons} lessons are ready` : "Lessons are being uploaded"}</Status>;
}

/** Only lists what the product really has. */
function included(p: Product): string[] {
  const files = [...(p.files > p.links ? [plural(p.files - p.links, "downloadable file")] : []), ...(p.links ? [plural(p.links, p.kind === "course" ? "reading link" : "link")] : [])];
  const all = p.modules.flatMap((m) => m.lessons);
  const count = (kind: string, word: string) => { const n = all.filter((l) => l.kind === kind).length; return n ? [plural(n, word)] : []; };
  return p.kind === "course"
    ? [...count("video", "video lesson"), ...count("article", "article"), ...count("lab", "lab"), ...count("resource", "resource"), ...(p.guides ? [plural(p.guides, "PDF study guide")] : []), ...files, "Notes and progress on any device", ...(p.page.noCertificate ? [] : ["Certificate with its own check page"]), access(p)]
    : [...(p.includes.length ? [`All ${p.includes.length} products listed below`] : [plural(p.lessons, "item")]), ...files, "Opens on any device", access(p)];
}
