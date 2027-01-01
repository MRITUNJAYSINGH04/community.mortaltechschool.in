/* The home page. Its words, pictures and the order of its sections come from Appearance in the admin panel (lib/site-content.ts holds the defaults). */
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CertificatePreview } from "@/components/certificate-preview";
import { OldLinks } from "@/components/old-links";
import { Avatar, Cover, Icon, Status } from "@/components/ui";
import { duration } from "@/lib/time";
import { isFree, isOpen, kindName, plural, videoSeconds, type Product } from "@/lib/catalog";
import { getContent } from "@/lib/content";
import { getCatalog } from "@/lib/region";
import { SITE } from "@/lib/site-url";
import { socials, type Link as SiteLink, type SectionId, type SiteContent } from "@/lib/site-content";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Tells search engines that this site, and these social pages, are one school called Mortal Tech School. */
function About({ content }: { content: SiteContent }) {
  const { instructor, links, seo } = content, id = `${SITE}/#school`;
  const graph = [
    { "@type": "EducationalOrganization", "@id": id, name: "Mortal Tech School", alternateName: ["MortalTechSchool", "Mortal Tech"], url: SITE, logo: `${SITE}/icon.svg`, image: `${SITE}/opengraph-image`, description: seo.text, email: links.email, founder: { "@type": "Person", name: instructor.name, ...(links.founder && { sameAs: [links.founder] }) }, sameAs: socials(content).filter((c) => c.href !== links.founder && c.icon !== "telegram").map((c) => c.href) },
    { "@type": "WebSite", "@id": `${SITE}/#website`, name: "Mortal Tech School", alternateName: "mortaltechschool.in", url: `${SITE}/`, publisher: { "@id": id } },
  ];
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c") }} />;
}

export default async function Home() {
  const [products, content] = await Promise.all([getCatalog(), getContent()]);
  return (
    <main className="overflow-x-clip">
      <About content={content} />
      <OldLinks />
      <Hero hero={content.hero} />
      {content.sections.filter((s) => s.on).map(({ id }) => <Section key={id} id={id} content={content} products={products} />)}
    </main>
  );
}

function Hero({ hero }: { hero: SiteContent["hero"] }) {
  return (
    <section className="relative isolate">
      {hero.backdrop === "gradient" && <div aria-hidden="true" className="absolute inset-0 -z-10" style={{ background: `linear-gradient(135deg, ${hero.from}, ${hero.to})` }} />}
      {hero.backdrop === "picture" && hero.image && (
        <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element -- the address can be on any host, so Next's image service can't be used */}
          <img src={hero.image} alt="" fetchPriority="high" className="size-full object-cover" />
          <div className="absolute inset-0 bg-canvas" style={{ opacity: hero.overlay / 100 }} />
          <div className="absolute inset-x-0 bottom-0 h-32 bg-linear-to-t from-canvas to-transparent" />
        </div>
      )}
      <div className={`wrap grid items-center gap-x-16 gap-y-12 pb-12 pt-9 sm:pb-16 sm:pt-12 lg:pb-24 lg:pt-20 ${hero.logo ? "lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]" : ""}`}>
        <div>
          <h1 className="text-[clamp(2.6rem,1.3rem+5vw,5rem)] leading-[0.98] tracking-[-0.04em]">{hero.title}</h1>
          {hero.text && <p className="mt-6 max-w-xl text-lg text-muted">{hero.text}</p>}
          <div className="btn-row mt-8 flex flex-wrap gap-3"><Cta {...hero.main} main /><Cta {...hero.second} /></div>
          {hero.proof.length > 0 && (
            <dl className="mt-10 grid sm:mt-12 max-w-xl grid-cols-3 gap-x-5">
              {hero.proof.map(({ figure, label, href }) => <div key={label} className="relative flex flex-col-reverse justify-end border-t border-edge pt-3"><dt className={`text-sm ${hero.backdrop === "plain" ? "text-low" : "text-muted"}`}>{href ? <a href={href} target="_blank" rel="noopener" className="after:absolute after:inset-0 hover:text-ink hover:underline">{label}</a> : label}</dt><dd className="font-display text-[1.9rem] font-semibold leading-tight tracking-[-0.03em]">{figure}</dd></div>)}
            </dl>
          )}
        </div>
        {hero.logo && <BigLogo />}
      </div>
    </section>
  );
}

const Cta = ({ label, href, main }: SiteLink & { main?: boolean }) => {
  const style = `btn ${main ? "btn-main" : ""}`;
  return !href ? null : href.startsWith("/") ? <Link href={href} className={style}>{label}</Link> : <a href={href} className={style} {...(href.startsWith("http") && { target: "_blank", rel: "noopener" })}>{label}</a>;
};

/** One block of the page. The admin decides the order, and which of them show. */
function Section({ id, content, products }: { id: SectionId; content: SiteContent; products: Product[] }): ReactNode {
  const courses = products.filter((p) => p.kind === "course"), picked = products.filter((p) => p.featured);
  const shown = picked.length ? picked.slice(0, 6) : courses.filter(isOpen).slice(0, 2);
  switch (id) {
    case "open": {
      if (!shown.length) return null;
      const free = shown.every(isFree), open = shown.every(isOpen);
      const title = picked.length ? "Featured" : shown.length > 1 ? `Two ${free ? "free " : ""}courses, open now` : `${free ? "A free course" : "A course"}, open now`;
      return (
        <section id="open" className="section"><div className="wrap">
          <h2 className="h2">{content.open.title || title}</h2>
          <p className="mb-9 mt-3 max-w-2xl text-[1.05rem] text-muted">{content.open.text || (open && !picked.length ? "Every lesson is ready to watch today." : "")}</p>
          <div className={shown.length > 1 ? "grid gap-6 lg:grid-cols-2" : "max-w-2xl"}>{shown.map((p) => <Featured key={p.id} product={p} />)}</div>
          {products.length > shown.length && <p className="btn-row mt-8 flex flex-wrap gap-3">{courses.length > 1 && <Link href="/courses" className="btn">See all {courses.length} courses</Link>}{products.length > courses.length && <Link href="/products" className="btn">See all products</Link>}</p>}
        </div></section>
      );
    }
    case "steps":
      return (
        <section className="section"><div className="wrap">
          <h2 className="h2">{content.steps.title}</h2>
          <ol className="mt-9 grid gap-8 md:grid-cols-3">
            {content.steps.items.map(({ title, text }, i) => <li key={title} className="border-t border-edge pt-5"><span className="grid size-9 place-items-center rounded-full bg-ink font-display font-semibold text-canvas" aria-hidden="true">{i + 1}</span><h3 className="mt-4 text-[1.3rem]">{title}</h3><p className="mt-2 text-muted">{text}</p></li>)}
          </ol>
        </div></section>
      );
    case "certificate": {
      const sample = shown.find((p) => p.kind === "course") ?? courses[0];
      return sample && <section className="section"><div className="wrap"><CertificatePreview title={sample.title} slug={sample.slug} percent={sample.passPercent} words={content.certificate} /></div></section>;
    }
    case "instructor": {
      const who = content.instructor, { email } = content.links;
      return (
        <section id="instructor" className="section"><div className="wrap grid items-center gap-x-14 gap-y-8 lg:grid-cols-2">
          <div>
            <h2 className="h2">{who.title}</h2>
            <div className="mt-7 flex items-center gap-5"><Avatar who={who} large /><div><p className="font-display text-xl font-semibold">{who.name}</p><p className="text-sm text-low">{who.role}</p></div></div>
            <p className="mt-5 max-w-lg whitespace-pre-line text-muted">{who.bio} {who.text}</p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {[...socials(content).filter((c) => c.icon !== "telegram"), { icon: "mail" as const, name: "Email", handle: email, href: `mailto:${email}` }].map((c) => (
              <li key={c.href}><a href={c.href} {...(c.href.startsWith("http") && { target: "_blank", rel: "noopener" })} className="panel flex h-full items-center gap-4 p-4 transition-colors hover:border-edge hover:bg-raised"><Icon name={c.icon} className="size-6 text-signal" /><span className="min-w-0"><span className="block font-semibold">{c.name}</span><span className="block break-words text-sm text-muted">{c.handle}</span></span></a></li>
            ))}
          </ul>
        </div></section>
      );
    }
    case "testimonials":
      return content.testimonials.items.length > 0 && (
        <section className="section"><div className="wrap">
          <h2 className="h2">{content.testimonials.title}</h2>
          <ul className="mt-9 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {content.testimonials.items.map((t) => (
              <li key={t.name + t.text} className="panel flex flex-col p-6"><blockquote className="whitespace-pre-line text-muted">{t.text}</blockquote><p className="mt-auto pt-5 font-semibold">{t.link ? <a className="link" href={t.link} target="_blank" rel="noopener">{t.name}</a> : t.name}</p>{t.role && <p className="text-sm text-low">{t.role}</p>}</li>
            ))}
          </ul>
        </div></section>
      );
    case "community":
      return (
        <section className="section"><div className="wrap flex flex-wrap items-center justify-between gap-x-14 gap-y-6">
          <div className="max-w-2xl"><h2 className="h2">{content.community.title}</h2><p className="mt-3 text-[1.05rem] text-muted">{content.community.text}</p></div>
          <Link href="/community" className="btn btn-main max-sm:w-full">{content.community.label}</Link>
        </div></section>
      );
    case "faq":
      return content.faq.items.length > 0 && (
        <section id="faq" className="section"><div className="wrap grid items-start gap-x-14 gap-y-8 lg:grid-cols-[20rem_minmax(0,1fr)]">
          <div><h2 className="h2">{content.faq.title}</h2><p className="mt-3 text-muted">{content.faq.text} <a className="link break-words text-ink" href={`mailto:${content.links.email}`}>{content.links.email}</a></p></div>
          <div className="border-t border-line" data-piece>
            {content.faq.items.map(({ title, text }) => (
              <details key={title} className="border-b border-line">
                <summary className="flex min-h-16 items-center justify-between gap-4 py-3.5 text-[1.05rem] font-semibold transition-colors hover:text-mint">{title}<Icon name="chevron" className="chevron size-[18px]" /></summary>
                <div><p className="max-w-2xl whitespace-pre-line pb-6 text-muted">{text}</p></div>
              </details>
            ))}
          </div>
        </div></section>
      );
  }
}

/** The logo, large, in four separate blocks so the cursors can stack it up one block at a time. */
const BigLogo = () => (
  <div aria-hidden="true" className="relative mx-auto hidden aspect-square w-full max-w-[21rem] overflow-hidden rounded-full border-[10px] border-[#fcfcfa] bg-black lg:block">
    {[[32.8, 32.8], [41.2, 49.6], [32.8, 66.4], [41.2, 83.2]].map(([left, top], i) => <span key={top} data-piece className="absolute w-[16.9%] bg-white" style={{ left: `${left}%`, top: `${top}%`, height: i === 3 ? "20%" : "16.9%" }} />)}
  </div>
);

function Featured({ product: p }: { product: Product }) {
  const video = videoSeconds(p), open = isOpen(p), course = p.kind === "course";
  return (
    <article className="card flex flex-col">
      <Cover slug={p.slug} kind={p.kind} track={p.track} thumbnail={p.thumbnail} className="max-h-60 border-b border-line object-cover" />
      <div className="flex flex-1 flex-col p-5 sm:p-7">
        <Status tone={open ? "ok" : "agents"}>{!open ? "Opening soon" : isFree(p) ? "Free" : "Open now"}</Status>
        <h3 className="mt-2 text-[1.55rem] leading-tight">{p.title}</h3>
        <p className="mt-3 text-muted">{p.summary}</p>
        <p className="mt-4 text-sm text-low">{course ? [plural(p.lessons, "lesson"), ...(video ? [`${duration(video)} of video`] : []), "certificate"].join(", ") : kindName(p)}</p>
        <div className="btn-row mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-6"><Link href={`/courses/${p.slug}`} className="btn btn-main">{open && isFree(p) ? "Start for free" : course ? "See the course" : "See what's inside"}<span className="sr-only">: {p.title}</span></Link>{course && <Link href={`/courses/${p.slug}#syllabus`} className="link tap text-sm text-muted">See all lessons</Link>}</div>
      </div>
    </article>
  );
}
