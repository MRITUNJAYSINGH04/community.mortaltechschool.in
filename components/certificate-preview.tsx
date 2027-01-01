/* A sample certificate, on the home page and course pages. */
import { certificatePath } from "@/lib/certificate-path";
import type { Words } from "@/lib/site-content";
import { Certificate } from "./certificate";

export function CertificatePreview({ title, slug, percent, words, heading = "h2" }: { title: string; slug: string; percent: number; words: Words; heading?: string }) {
  return (
    <div className="grid items-center gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,0.65fr)_minmax(0,1.35fr)]">
      <div>
        <h2 className={heading}>{words.title}</h2>
        <p className="mt-3 text-muted">{words.text || `Finish ${percent}% of the lessons and it's made for you. Scan the code on it and your own page opens on this site, with your name and course, so an employer can see it's real.`}</p>
      </div>
      <Certificate sample name="Your name" title={title} date="The day you finish" id="#482913" address={`mortaltechschool.in/${certificatePath("Your name", slug, "482913")}`} />
    </div>
  );
}
