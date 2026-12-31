import Link from "next/link";
import { Catalog } from "@/components/catalog";
import { CertificatePreview } from "@/components/certificate-preview";
import { Lab } from "@/components/lab";
import { LeadForm } from "@/components/lead-form";
import { OldLinks } from "@/components/old-links";
import { Cover, Icon, LevelBadge, Tick } from "@/components/ui";
import type { Product } from "@/lib/catalog";
import { getCatalog } from "@/lib/region";

const FAQ: [string, string][] = [
  ["I'm a complete beginner. Where do I start?", "With the Ethical Hacking & Digital Forensics Bootcamp. It starts with setting up a safe lab on your own computer and assumes no coding. If you'd rather investigate than break into things, start with Digital Detective."],
  ["What computer do I need?", "For the hacking courses, one that can run a virtual machine: 8 GB of memory works and 16 GB is comfortable. For OSINT, any computer with a browser. You can watch lessons on a phone, but you'll need a computer to practise."],
  ["Is this legal?", "Yes, on systems you own or have written permission to test. Every lab runs on your own machine. Testing anything else without permission is a crime in most countries, and we don't help with it."],
  ["Will this get me a job?", "We can't promise that, and you should be wary of anyone who does. You'll finish with skills you can show: a lab you built, reports you wrote and findings you can explain. Those help in interviews and bug bounty work."],
  ["What is the certificate worth?", "It shows you finished every lesson, and anyone can check it on our site. It's not an industry certification such as CEH, Security+ or OSCP, and we don't claim it is."],
  ["Can I get a refund?", "Sales are final once you have access, because everything opens at once. Read the full syllabus first. If you were charged twice, or paid and didn't get access, email us and we'll put it right."],
  ["How long do I have access?", "There's no expiry date on your courses. Sign in on any device with the email you bought with."],
];

const PATH: [slug: string, why: string][] = [
  ["bootcamp", "Build a lab and learn every area once: networks, web, cloud and Android."],
  ["blackhat", "Go deeper on Wi-Fi, packet capture and Metasploit in a closed lab."],
  ["android", "Specialise: take apps apart, score what you find, and report it."],
];

export default async function Home() {
  const products = await getCatalog();
  const courses = products.filter((p) => p.kind === "course");
  const first = courses[0];
  const path = PATH.flatMap(([slug, why]) => { const product = courses.find((p) => p.slug === slug); return product ? [{ product, why }] : []; });

  return (
    <main>
      <OldLinks />
      <section className="wrap grid items-center gap-x-16 gap-y-12 pb-14 pt-11 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] lg:pb-16 lg:pt-[4.5rem]">
        <div>
          <h1 className="text-[clamp(2.4rem,1.5rem+3vw,3.5rem)] font-extrabold leading-[1.07] tracking-[-0.022em]">Cybersecurity skills you can prove</h1>
          <p className="mb-8 mt-5 max-w-lg text-lg text-muted">Practitioner-led courses in ethical hacking, OSINT and Android security. You practise in your own lab, and finish with a certificate anyone can check.</p>
          <div className="flex flex-wrap gap-3">
            <a href="#courses" className="btn btn-main">Explore courses</a>
            {first && <Link href={`/courses/${first.slug}`} className="btn">{first.slug === "bootcamp" ? "Start with the bootcamp" : "See our first course"}</Link>}
          </div>
        </div>
        {first && <ProductFrame course={first} />}
      </section>

      <div className="border-y border-line bg-surface">
        <dl className="wrap grid grid-cols-2 lg:grid-cols-4">
          <Proof figure="400K+" label="people follow our work" />
          <Proof figure={`${courses.reduce((n, p) => n + p.lessons, 0)} lessons`} label={`across ${courses.length} ${courses.length === 1 ? "course" : "courses"}`} />
          <Proof figure="Your own lab" label="Kali, Burp Suite, Metasploit" />
          <Proof figure="Verifiable" label="certificate for every course" />
        </dl>
      </div>

      <section id="courses" className="section border-t-0"><div className="wrap">
        <h2 className="h2">Find your course</h2>
        <p className="mt-2.5 max-w-2xl text-[1.05rem] text-muted">Every course shows its full syllabus and tools before you pay.</p>
        <Catalog products={products} />
      </div></section>

      {path.length > 1 && (
        <section className="section"><div className="wrap">
          <h2 className="h2">From first virtual machine to first bug report</h2>
          <p className="mt-2.5 max-w-2xl text-[1.05rem] text-muted">A path for beginners who want to work in security testing.</p>
          <ol className="panel mt-9 grid overflow-hidden max-md:divide-y md:auto-cols-fr md:grid-flow-col md:divide-x divide-line">
            {path.map(({ product: p, why }, i) => (
              <li key={p.id} className="relative flex flex-col p-6 transition-colors hover:bg-raised">
                <span className="font-mono text-[0.8rem] text-low">Step {i + 1}</span>
                <h3 className="my-2 text-lg"><Link href={`/courses/${p.slug}`} className="after:absolute after:inset-0">{p.title}</Link></h3>
                <p className="mb-4 text-sm text-muted">{why}</p>
                <p className="mt-auto"><LevelBadge level={p.level} /></p>
              </li>
            ))}
          </ol>
        </div></section>
      )}

      <section className="section"><div className="wrap grid items-center gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div>
          <h2 className="h2">Try an exercise now</h2>
          <p className="mt-3 text-muted">Run a scan, trace a photo or attack a chatbot, one command at a time. Each step explains what the result means, the way our lessons do.</p>
        </div>
        <Lab />
      </div></section>

      {first && <section className="section"><div className="wrap"><CertificatePreview title={first.title} lessons={first.lessons} /></div></section>}

      <section id="cheat-sheet" className="section"><div className="wrap grid items-center gap-x-14 gap-y-8 lg:grid-cols-2">
        <div>
          <h2 className="h2">Free: the starter cyber and AI cheat sheet</h2>
          <p className="mt-3 max-w-lg text-muted">The commands, search operators and AI security checks we use most, each with a line on when to use it. Prints on a few pages.</p>
        </div>
        <div className="panel p-6"><LeadForm interest="cheat-sheet" button="Get the cheat sheet" done={<><p>Your cheat sheet is ready.</p><a className="btn btn-main mt-3" href="/toolkit">Open it</a></>} /></div>
      </div></section>

      <section id="faq" className="section"><div className="wrap grid items-start gap-x-14 gap-y-8 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <h2 className="h2">Before you buy</h2>
        <div className="panel divide-y divide-line overflow-hidden">
          {FAQ.map(([question, answer]) => (
            <details key={question}>
              <summary className="flex min-h-14 items-center justify-between gap-4 px-5 py-3.5 font-semibold hover:bg-raised">{question}<Icon name="chevron" className="chevron size-[18px]" /></summary>
              <p className="max-w-2xl px-5 pb-5 text-muted">{answer}</p>
            </details>
          ))}
        </div>
      </div></section>
    </main>
  );
}

const Proof = ({ figure, label }: { figure: string; label: string }) => (
  <div className="flex flex-col-reverse justify-end border-line py-5 lg:py-6 lg:[&+div]:border-l lg:[&+div]:pl-6"><dt className="text-sm text-muted">{label}</dt><dd className="font-display text-xl font-bold sm:text-[1.45rem]">{figure}</dd></div>
);

/** A drawing of the learning page, made from the real syllabus. */
function ProductFrame({ course }: { course: Product }) {
  const at = Math.min(4, course.modules.length - 1);
  return (
    <Link href={`/courses/${course.slug}`} aria-label={`See ${course.title}`} className="block overflow-hidden rounded-[14px] border border-line bg-surface shadow-[0_30px_80px_-30px_#000] transition-colors hover:border-edge">
      <div aria-hidden="true">
        <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-3 text-[0.85rem]"><span className="font-semibold">{course.title}</span><span className="font-mono text-low">12%</span></div>
        <div className="grid sm:grid-cols-[1.55fr_1fr]">
          <div>
            <div className="relative">
              <Cover slug={course.slug} kind={course.kind} track={course.track} thumbnail={course.thumbnail} />
              <span className="absolute inset-0 grid place-items-center"><span className="grid size-[58px] place-items-center rounded-full bg-signal text-canvas"><Icon name="play" className="size-[26px]" /></span></span>
            </div>
            <div className="p-4"><p className="font-display font-bold leading-snug">{course.modules[at]?.lessons[0]?.title}</p><p className="mt-1 text-[0.8rem] text-low">Module {at + 1}: {course.modules[at]?.title}</p></div>
          </div>
          <div className="border-line p-3.5 text-[0.82rem] max-sm:border-t sm:border-l">
            <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full w-[12%] rounded-full bg-signal" /></div>
            {course.modules.slice(0, 5).map((m, i) => <p key={i} className={`flex gap-2.5 py-[7px] leading-snug ${i === at ? "text-ink" : "text-low"}`}><Tick on={i < 3} /><span className="pt-px">{m.title}</span></p>)}
          </div>
        </div>
      </div>
    </Link>
  );
}
