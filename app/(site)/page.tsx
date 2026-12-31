import Link from "next/link";
import { AgentRun } from "@/components/agent-run";
import { Catalog } from "@/components/catalog";
import { CertificatePreview } from "@/components/certificate-preview";
import { CourseExplorer } from "@/components/course-explorer";
import { Lab } from "@/components/lab";
import { LeadForm } from "@/components/lead-form";
import { OldLinks } from "@/components/old-links";
import { PromptBench } from "@/components/prompt-bench";
import { Cover, Icon, Status } from "@/components/ui";
import { duration } from "@/lib/time";
import { isFree, plural, videoSeconds, type Product } from "@/lib/catalog";
import { getCatalog, getCounters } from "@/lib/region";

const FAQ: [string, string][] = [
  ["When do the other AI courses open?", "The AI defence module in the Ultimate Cybersecurity & AI Defense Bootcamp is open now. For the rest we haven't set a date. The plans are public so you can see what each one will cover. Join a waitlist and we'll write to you once, when that course opens."],
  ["I'm a complete beginner. Where do I start?", "If you want to test systems, the Ethical Hacking Masterclass: it starts with a safe lab on your own computer and assumes no coding. If you want to protect them, the Cybersecurity & AI Defense Bootcamp. If you'd rather investigate than break into things, start with Digital Detective. For AI, LLM Foundations will be the first step."],
  ["What computer do I need?", "For the hacking courses, one that can run a virtual machine: 8 GB of memory works and 16 GB is comfortable. For OSINT and AI, any computer with a browser. You can watch lessons on a phone, but you'll need a computer to practise."],
  ["Is this legal?", "Yes, on systems you own or have written permission to test. Every lab runs on your own machine. Testing anything else without permission is a crime in most countries, and we don't help with it."],
  ["Will this get me a job?", "We can't promise that, and you should be wary of anyone who does. You'll finish with skills you can show: a lab you built, reports you wrote and findings you can explain. Those help in interviews and bug bounty work."],
  ["What is the certificate worth?", "It shows you finished at least 75% of the course, and anyone can check it on our site. It's not an industry certification such as CEH, Security+ or OSCP, and we don't claim it is."],
  ["Can I get a refund?", "Sales are final once you have access, because everything opens at once. Read the full syllabus first. If you were charged twice, or paid and didn't get access, email us and we'll put it right."],
  ["How long do I have access?", "There's no expiry date on your courses. Sign in on any device with the email you bought with."],
];

export default async function Home() {
  const [products, counters] = await Promise.all([getCatalog(), getCounters()]);
  const courses = products.filter((p) => p.kind === "course");
  const flagships = courses.filter((c) => !c.waitlist && c.lessonsReady > 0 && c.lessonsReady === c.lessons).slice(0, 2);
  const planned = courses.some((c) => c.waitlist);
  const figures: [string, string][] = [
    ["400K+", "follow our work"],
    [courses.reduce((n, p) => n + p.lessons, 0).toLocaleString("en"), planned ? "lessons, open and planned" : "lessons"],
    ...(counters && counters.learners > 0 ? [[counters.learners.toLocaleString("en"), counters.learners === 1 ? "student enrolled" : "students enrolled"] as [string, string]] : []),
    ...(counters && counters.lessonsDone > 0 ? [[counters.lessonsDone.toLocaleString("en"), counters.lessonsDone === 1 ? "lesson finished" : "lessons finished"] as [string, string]] : []),
    ...(!counters?.learners ? [[String(products.filter((p) => p.kind !== "course").length), "toolkits and vaults"] as [string, string]] : []),
  ];

  return (
    <main className="overflow-x-clip">
      <OldLinks />
      <section className="wrap pb-16 pt-10 lg:pb-24 lg:pt-16">
        <h1 className="build text-[clamp(2.9rem,1.1rem+6.6vw,6.5rem)] leading-[0.92] tracking-[-0.045em]"><span className="block">Build with AI.</span><span className="block text-low">Then learn to break it.</span></h1>
        <div className="mt-10 grid gap-x-16 gap-y-12 lg:mt-14 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <div className="build">
            <p className="max-w-md text-lg text-muted">AI and agents that do real work, and the security to match: ethical hacking, offensive security and OSINT, practised in a lab you own.</p>
            <div className="mt-8 flex flex-wrap gap-3"><a href="#courses" className="btn btn-main">See the courses</a><a href="#prompts" className="btn">Try fixing a prompt</a></div>
            <dl className="mt-12 grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-3">
              {figures.map(([figure, label]) => <div key={label} className="flex flex-col-reverse justify-end border-t border-line pt-3"><dt className="text-sm text-low">{label}</dt><dd className="font-display text-[1.75rem] font-semibold leading-tight tracking-[-0.03em]">{figure}</dd></div>)}
            </dl>
          </div>
          <div className="build min-w-0"><AgentRun /></div>
        </div>
      </section>

      {flagships.length > 0 && (
        <section id="flagship" className="section"><div className="wrap">
          <h2 className="h2">{flagships.length > 1 ? "Two flagship courses, open now" : "Our flagship course, open now"}</h2>
          <p className="mb-9 mt-3 max-w-2xl text-[1.05rem] text-muted">Every lesson has written notes, commands to try and questions to check yourself. Each module comes with a PDF study guide.</p>
          <div className="grid gap-6 lg:grid-cols-2">{flagships.map((p) => <Flagship key={p.id} product={p} />)}</div>
        </div></section>
      )}

      <section id="courses" className="section"><div className="wrap">
        <h2 className="h2">The whole catalogue</h2>
        <p className="mt-3 max-w-2xl text-[1.05rem] text-muted">Every syllabus is public, down to the lesson.{planned && " The AI courses are planned: read what each one will cover, and join the waitlist for the ones you want."}</p>
        <Catalog products={products} />
      </div></section>

      <section id="prompts" className="section"><div className="wrap">
        <h2 className="h2">Fix this prompt</h2>
        <p className="mb-9 mt-3 max-w-2xl text-[1.05rem] text-muted">A one-line prompt looks fine until a program has to use the answer. Switch each part on and see which problem it solves.</p>
        <PromptBench />
      </div></section>

      {courses.length > 0 && (
        <section className="section"><div className="wrap">
          <h2 className="h2">Read the syllabus first</h2>
          <p className="mb-9 mt-3 max-w-2xl text-[1.05rem] text-muted">Pick a course, then a module, and see every lesson in it.</p>
          <CourseExplorer courses={courses} />
        </div></section>
      )}

      <section className="section"><div className="wrap grid items-center gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)]">
        <div>
          <h2 className="h2">Now try breaking something</h2>
          <p className="mt-3 text-muted">Run a scan, trace a photo or attack a chatbot, one command at a time. Each step explains what the result means, the way our lessons do.</p>
        </div>
        <Lab />
      </div></section>

      {courses[0] && <section className="section"><div className="wrap"><CertificatePreview title={(courses.find((c) => !c.waitlist) ?? courses[0]).title} /></div></section>}

      <section id="cheat-sheet" className="section"><div className="wrap grid items-center gap-x-14 gap-y-8 lg:grid-cols-2">
        <div>
          <h2 className="h2">Free: the starter cyber and AI cheat sheet</h2>
          <p className="mt-3 max-w-lg text-muted">The commands, search operators and AI security checks we use most, each with a line on when to use it. Prints on a few pages.</p>
        </div>
        <div className="panel p-6"><LeadForm interest="cheat-sheet" button="Get the cheat sheet" done={<><p>Your cheat sheet is ready.</p><Link className="btn btn-main mt-3" href="/toolkit">Open it</Link></>} /></div>
      </div></section>

      <section id="faq" className="section"><div className="wrap grid items-start gap-x-14 gap-y-8 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <h2 className="h2">Before you buy</h2>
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

function Flagship({ product: p }: { product: Product }) {
  const video = videoSeconds(p);
  return (
    <article className="card flex flex-col">
      <Cover slug={p.slug} kind={p.kind} track={p.track} thumbnail={p.thumbnail} className="max-h-60 border-b border-line object-cover" />
      <div className="flex flex-1 flex-col p-6 sm:p-7">
        <Status doing="CURRICULUM_SYNC" done="CURRICULUM_READY" plain="Every lesson is ready" tone={p.track === "ai" ? "ai" : "ok"} />
        <h3 className="mt-2 text-[1.55rem] leading-tight">{p.title}</h3>
        <p className="mt-3 text-muted">{p.summary}</p>
        <p className="mt-4 text-sm text-low">{[plural(p.modules.length, "module"), plural(p.lessons, "lesson"), ...(video ? [`${duration(video)} of video`] : []), "certificate"].join(", ")}</p>
        <div className="mt-auto flex flex-wrap items-center gap-4 pt-6"><Link href={`/courses/${p.slug}`} className="btn btn-main">{isFree(p) ? "Start for free" : "See the course"}<span className="sr-only">: {p.title}</span></Link><Link href={`/courses/${p.slug}#syllabus`} className="link text-sm text-muted">Read the syllabus</Link></div>
      </div>
    </article>
  );
}
