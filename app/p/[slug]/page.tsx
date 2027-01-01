/* A product on a page of its own, without the site's menu. Hidden products are sold this way. */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { EnrolButton } from "@/components/checkout";
import { Faq } from "@/components/faq";
import { Markdown } from "@/components/markdown";
import { UnderButton, Price, PricingProvider } from "@/components/pricing-context";
import { Reviews } from "@/components/reviews";
import { titled, ToolList } from "@/components/tool-list";
import { Traffic } from "@/components/traffic";
import { TrackView } from "@/components/track-view";
import { CheckItem, Instructor, Logo } from "@/components/ui";
import { access, coloured, Gallery, Hero, Joined, More, Skills } from "@/components/product-parts";
import { isFree, kindName, plural, shows, type Product } from "@/lib/catalog";
import { getContent } from "@/lib/content";
import { getViewer } from "@/lib/http";
import { offersFor } from "@/lib/offers";
import { contact } from "@/lib/phone";
import { bumpOf, canSell, getCatalog, getRates, getRegion, getSellable, getZones, movedTo } from "@/lib/region";
import { getReviews } from "@/lib/reviews";
import { hasAccount } from "@/lib/session";
import { SITE } from "@/lib/site-url";
import { hasProduct } from "@/lib/store";
import { getUser } from "@/lib/users";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getSellable((await params).slug);
  if (!p) return { title: "Not found" };
  const picture = p.thumbnail && new URL(p.thumbnail, SITE).href;
  return { title: p.title, description: p.summary || undefined, robots: p.hidden ? { index: false } : undefined, alternates: { canonical: p.hidden ? undefined : `/courses/${p.slug}` }, openGraph: { title: p.title, description: p.summary || undefined, ...(picture && { images: [picture] }) } };
}

/** One product on its own page, with nothing else to click. Made to be shared as a link. */
export default async function Page({ params }: Props) {
  const { slug } = await params;
  const [p, region, rates, zones, viewer, { instructor, links }] = await Promise.all([getSellable(slug), getRegion(), getRates(), getZones(), getViewer().catch(() => null), getContent()]);
  if (!p) {
    const now = await movedTo(slug);
    return now ? redirect(`/p/${now}`) : notFound();
  }
  const [owned, reviews, offers, bump, all] = await Promise.all([viewer ? hasProduct(viewer, p.id).then((had) => had?.theirs ?? false, () => false) : false, shows(p, "reviews") ? getReviews(p.id) : [], hasAccount(viewer) ? offersFor(viewer.email).catch(() => ({})) : {}, bumpOf(p), getCatalog()]), user = hasAccount(viewer) ? await getUser(viewer.email).catch(() => undefined) : undefined;
  const more = shows(p, "more") ? all.filter((m) => p.page.more?.includes(m.id) && m.id !== p.id) : [];
  return (
    <PricingProvider region={region} rates={rates} zones={zones} onSale={canSell(p) ? [p.slug] : []} me={hasAccount(viewer) ? contact(viewer.email) : null} buyer={{ name: user?.name ?? "", phone: user?.phone ?? "" }} offers={offers}>
      <div className="site" style={coloured(p)}>
      <Traffic /><TrackView slug={p.slug} />
      <header className="border-b border-line"><div className="wrap flex h-[4.25rem] items-center justify-between gap-4"><Link href="/" className="rounded-lg"><Logo short /></Link><Link href={viewer ? "/dashboard" : "/login"} className="btn btn-small">{viewer ? "My learning" : "Sign in"}</Link></div></header>
      {/* eslint-disable-next-line @next/next/no-img-element -- the address can be on any host */}
      {p.page.header && <img src={p.page.header} alt="" className="max-h-[22rem] w-full border-b border-line object-cover" />}
      <main className="wrap grid items-start gap-x-12 gap-y-9 pb-28 pt-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] lg:pb-20 lg:pt-12">
        <div className="min-w-0">
          <Hero p={p} className="rounded-md border border-line" />
          <p className="mt-7 text-sm text-low">{kindName(p)}</p>
          <h1 className="h1 mt-1">{p.title}</h1>
          {p.summary && <p className="mt-4 max-w-2xl text-lg text-muted">{p.summary}</p>}
          <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3">{shows(p, "about") && <Instructor who={instructor} />}<Joined p={p} /></div>
        </div>
        <aside className="lg:sticky lg:top-8 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="panel p-6">
            {owned ? <p className="font-semibold">You have this.</p> : <Price product={p} className="text-3xl font-semibold" />}
            <div className="mt-4">{owned ? <Link className="btn btn-main w-full" href={p.kind === "bundle" ? "/dashboard" : `/learn/${p.slug}`}>Open it</Link> : <EnrolButton product={p} bump={bump} label={p.page.button || undefined} className="mb-3 w-full" />}</div>
            {!owned && !isFree(p) && <UnderButton product={p} />}
            {shows(p, "highlights") && <ul className="mt-5 grid gap-2.5 border-t border-line pt-5 text-[0.92rem]">{included(p).map((item) => <CheckItem key={item}>{item}</CheckItem>)}</ul>}
          </div>
          <p className="mt-4 text-sm text-low">Questions? <a className="link" href={`mailto:${links.email}`}>{links.email}</a>. <Link className="link" href="/policies">Refunds, privacy and terms</Link></p>
        </aside>
        <div className="grid min-w-0 gap-12 empty:hidden">
          {p.page.body && <div><Markdown text={p.page.body} /></div>}
          {shows(p, "benefits") && p.outcomes.length > 0 && <section><h2 className="mb-4 text-[1.5rem]">{p.kind === "course" ? "What you'll learn" : "What it's for"}</h2><ToolList tools={p.outcomes.map(titled)} /></section>}
          <section className="empty:hidden [&>h2:first-child]:mt-0"><Skills p={p} /></section>
          <section className="empty:hidden"><Gallery p={p} /></section>
          {p.includes.length > 0 && <section><h2 className="mb-4 text-[1.5rem]">What you get</h2><ul className="panel divide-y divide-line">{p.includes.map((i) => <li key={i.slug} className="px-5 py-3.5 font-semibold">{i.title}</li>)}</ul></section>}
          {shows(p, "faq") && p.page.faq && p.page.faq.length > 0 && <section><h2 className="mb-5 text-[1.5rem]">Questions and answers</h2><Faq items={p.page.faq} /></section>}
          {reviews.length > 0 && <section><h2 className="mb-5 text-[1.5rem]">What buyers say</h2><Reviews reviews={reviews} /></section>}
          {more.length > 0 && <section><h2 className="mb-5 text-[1.5rem]">You may also like</h2><More items={more} /></section>}
        </div>
      </main>
      </div>
    </PricingProvider>
  );
}

const included = (p: Product) => [
  ...(p.includes.length ? [plural(p.includes.length, "product")] : []), ...(p.lessons ? [plural(p.lessons, p.kind === "course" ? "lesson" : "item")] : []), ...(p.files ? [plural(p.files, p.format === "link" ? "private link" : "file")] : []),
  p.ready ? (isFree(p) ? "Opens in one click" : "Opens as soon as you pay") : "Opens as we add it", "Yours on every device", access(p),
];
