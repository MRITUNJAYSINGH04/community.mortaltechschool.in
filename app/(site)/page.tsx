import Link from "next/link";
import { CertificatePreview } from "@/components/certificate-preview";
import { OldLinks } from "@/components/old-links";
import { Avatar, Cover, Icon, Status } from "@/components/ui";
import { duration } from "@/lib/time";
import { isFree, isOpen, PASS_PERCENT, plural, videoSeconds, type Product } from "@/lib/catalog";
import { getCatalog } from "@/lib/region";
import { CHANNELS, EMAIL, INSTRUCTOR, PROOF } from "@/lib/site";

const STEPS: [string, string][] = [
  ["Pick a course", "Read the full lesson list first. Then sign in with your email and start."],
  ["Watch and practise", "Short videos with written notes, commands to try and a PDF guide for each module."],
  ["Get your certificate", `Finish ${PASS_PERCENT}% of the lessons and your certificate is made for you, with its own page on this site.`],
];

const FAQ: [string, string][] = [
  ["I'm a complete beginner. Where do I start?", "With the Ethical Hacking Masterclass if you want to test systems: it starts with a safe lab on your own computer and assumes no coding. If you want to protect them, take the Cybersecurity & AI Defense Bootcamp."],
  ["What computer do I need?", "For the hacking courses, one that can run a virtual machine: 8 GB of memory works and 16 GB is comfortable. For everything else, any computer with a browser. You can watch lessons on a phone, but you'll need a computer to practise."],
  ["Is this legal?", "Yes, on systems you own or have written permission to test. Every lab runs on your own machine. Testing anything else without permission is a crime in most countries, and we don't help with it."],
  ["What is the certificate worth?", `It shows you finished at least ${PASS_PERCENT}% of the course, and anyone can check it on our site. It's not an industry certification such as CEH, Security+ or OSCP, and we don't claim it is.`],
  ["Will this get me a job?", "We can't promise that, and you should be wary of anyone who does. You'll finish with skills you can show: a lab you built, reports you wrote and findings you can explain."],
  ["Can I get a refund?", "Sales are final once you have access, because everything opens at once. If you were charged twice, or paid and didn't get access, email us and we'll put it right."],
];

export default async function Home() {
  const products = await getCatalog();
  const courses = products.filter((p) => p.kind === "course"), open = courses.filter(isOpen).slice(0, 2);
  const free = open.length > 0 && open.every(isFree);

  return (
    <main className="overflow-x-clip">
      <OldLinks />
      <section className="wrap grid items-center gap-x-16 gap-y-12 pb-16 pt-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)] lg:pb-24 lg:pt-20">
        <div>
          <h1 className="text-[clamp(2.6rem,1.3rem+5vw,5rem)] leading-[0.98] tracking-[-0.04em]">Learn ethical hacking and AI, step by step.</h1>
          <p className="mt-6 max-w-xl text-lg text-muted">Video courses by {INSTRUCTOR.name}, with written notes, PDF guides and a certificate anyone can check. No experience needed.</p>
          <div className="mt-8 flex flex-wrap gap-3"><Link href="/courses" className="btn btn-main">See all courses</Link><Link href="/community" className="btn">Join the community</Link></div>
          <dl className="mt-12 grid max-w-xl grid-cols-3 gap-x-5">
            {PROOF.map(({ figure, label, href }) => <div key={label} className="flex flex-col-reverse justify-end border-t border-edge pt-3"><dt className="text-sm text-low"><a href={href} target="_blank" rel="noopener" className="hover:text-ink hover:underline">{label}</a></dt><dd className="font-display text-[1.9rem] font-semibold leading-tight tracking-[-0.03em]">{figure}</dd></div>)}
          </dl>
        </div>
        <BigLogo />
      </section>

      {open.length > 0 && (
        <section id="open" className="section"><div className="wrap">
          <h2 className="h2">{open.length > 1 ? `Two ${free ? "free " : ""}courses, open now` : `${free ? "A free course" : "A course"}, open now`}</h2>
          <p className="mb-9 mt-3 max-w-2xl text-[1.05rem] text-muted">Every lesson is ready to watch today.</p>
          <div className="grid gap-6 lg:grid-cols-2">{open.map((p) => <Open key={p.id} product={p} />)}</div>
          <p className="mt-8"><Link href="/courses" className="btn">See all {products.length} courses and toolkits</Link></p>
        </div></section>
      )}

      <section className="section"><div className="wrap">
        <h2 className="h2">How it works</h2>
        <ol className="mt-9 grid gap-8 md:grid-cols-3">
          {STEPS.map(([title, text], i) => <li key={title} className="border-t border-edge pt-5"><span className="grid size-9 place-items-center rounded-full bg-ink font-display font-semibold text-canvas" aria-hidden="true">{i + 1}</span><h3 className="mt-4 text-[1.3rem]">{title}</h3><p className="mt-2 text-muted">{text}</p></li>)}
        </ol>
      </div></section>

      {open[0] && <section className="section"><div className="wrap"><CertificatePreview title={open[0].title} slug={open[0].slug} /></div></section>}

      <section id="instructor" className="section"><div className="wrap grid items-center gap-x-14 gap-y-8 lg:grid-cols-2">
        <div>
          <h2 className="h2">Who teaches here</h2>
          <div className="mt-7 flex items-center gap-5"><Avatar large /><div><p className="font-display text-xl font-semibold">{INSTRUCTOR.name}</p><p className="text-sm text-low">{INSTRUCTOR.role}</p></div></div>
          <p className="mt-5 max-w-lg text-muted">{INSTRUCTOR.bio} Watch the free videos first and see if the teaching suits you.</p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {([["youtube", CHANNELS.youtube.name, CHANNELS.youtube.handle, CHANNELS.youtube.href], ["instagram", CHANNELS.instagram.name, CHANNELS.instagram.handle, CHANNELS.instagram.href], ["instagram", "Mritunjay on Instagram", CHANNELS.founder.handle, CHANNELS.founder.href], ["mail", "Email", EMAIL, `mailto:${EMAIL}`]] as const).map(([icon, name, handle, href]) => (
            <li key={href}><a href={href} {...(href.startsWith("http") && { target: "_blank", rel: "noopener" })} className="panel flex h-full items-center gap-4 p-4 transition-colors hover:border-edge hover:bg-raised"><Icon name={icon} className="size-6 text-signal" /><span className="min-w-0"><span className="block font-semibold">{name}</span><span className="block break-words text-sm text-muted">{handle}</span></span></a></li>
          ))}
        </ul>
      </div></section>

      <section className="section"><div className="wrap flex flex-wrap items-center justify-between gap-x-14 gap-y-6">
        <div className="max-w-2xl"><h2 className="h2">Join our free community</h2><p className="mt-3 text-[1.05rem] text-muted">For students, developers, creators and founders, on WhatsApp and Telegram. Be the first to hear about workshops, courses and new lessons.</p></div>
        <Link href="/community" className="btn btn-main">Join the community</Link>
      </div></section>

      <section id="faq" className="section"><div className="wrap grid items-start gap-x-14 gap-y-8 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div><h2 className="h2">Questions</h2><p className="mt-3 text-muted">Something else? Write to <a className="link break-words text-ink" href={`mailto:${EMAIL}`}>{EMAIL}</a>.</p></div>
        <div className="border-t border-line" data-piece>
          {FAQ.map(([question, answer]) => (
            <details key={question} className="border-b border-line">
              <summary className="flex min-h-16 items-center justify-between gap-4 py-3.5 text-[1.05rem] font-semibold transition-colors hover:text-mint">{question}<Icon name="chevron" className="chevron size-[18px]" /></summary>
              <div><p className="max-w-2xl pb-6 text-muted">{answer}</p></div>
            </details>
          ))}
        </div>
      </div></section>
    </main>
  );
}

/** The logo, large, in four separate blocks so the cursors can stack it up one block at a time. */
const BigLogo = () => (
  <div aria-hidden="true" className="relative mx-auto hidden aspect-square w-full max-w-[21rem] overflow-hidden rounded-full border-[10px] border-[#fcfcfa] bg-black lg:block">
    {[[32.8, 32.8], [41.2, 49.6], [32.8, 66.4], [41.2, 83.2]].map(([left, top], i) => <span key={top} data-piece className="absolute w-[16.9%] bg-white" style={{ left: `${left}%`, top: `${top}%`, height: i === 3 ? "20%" : "16.9%" }} />)}
  </div>
);

function Open({ product: p }: { product: Product }) {
  const video = videoSeconds(p);
  return (
    <article className="card flex flex-col">
      <Cover slug={p.slug} kind={p.kind} track={p.track} thumbnail={p.thumbnail} className="max-h-60 border-b border-line object-cover" />
      <div className="flex flex-1 flex-col p-6 sm:p-7">
        <Status tone="ok">{isFree(p) ? "Free" : "Open now"}</Status>
        <h3 className="mt-2 text-[1.55rem] leading-tight">{p.title}</h3>
        <p className="mt-3 text-muted">{p.summary}</p>
        <p className="mt-4 text-sm text-low">{[plural(p.lessons, "lesson"), ...(video ? [`${duration(video)} of video`] : []), "certificate"].join(", ")}</p>
        <div className="mt-auto flex flex-wrap items-center gap-4 pt-6"><Link href={`/courses/${p.slug}`} className="btn btn-main">{isFree(p) ? "Start for free" : "See the course"}<span className="sr-only">: {p.title}</span></Link><Link href={`/courses/${p.slug}#syllabus`} className="link text-sm text-muted">See all lessons</Link></div>
      </div>
    </article>
  );
}
