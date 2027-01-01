import plan from "@/data/course-plan.json";
import { ProductInput } from "@/lib/admin-input";
import { answer, Problem, requireAdmin } from "@/lib/http";
import { refreshCatalog, refreshContent } from "@/lib/refresh";
import { complete, DEFAULTS } from "@/lib/site-content";
import { ContentInput, readContent } from "@/lib/site-input";
import { getPublished, publishSite } from "@/lib/site-store";
import { getForEditing, listAllProducts, saveProduct } from "@/lib/store";

const renamed = plan.rename as Record<string, string>;

/** Runs once: keeps one lesson per topic, and takes YouTube off the public pages. Removed after use. */
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("courses"); await requireAdmin("site");
    const row = (await listAllProducts()).find((p) => p.slug === "ethical-hacking-masterclass"), now = row && (await getForEditing(row.id));
    if (!now) throw new Problem(404, "The masterclass was not found.");
    const key = (l: { video: string; title: string }) => l.video || l.title, all = now.modules.flatMap((m) => m.lessons);
    const extra = all.find((l) => key(l) === plan.note[0])?.body ?? "";
    const modules = now.modules.map((m, i) => {
      const lessons = m.lessons.filter((l) => !plan.drop.includes(key(l))).map((l) => ({
        ...l, title: renamed[key(l)] ?? l.title, body: key(l) === plan.note[1] && extra ? extra : l.body, files: l.files.filter((f) => !/youtu\.?be/i.test(f.link)),
      }));
      return { ...m, lessons: i ? lessons : lessons.sort((a, b) => plan.first.indexOf(key(a)) - plan.first.indexOf(key(b))) };
    });
    const input = ProductInput.parse({
      ...now, modules,
      summary: "One free course, in order: build a lab, learn networks, information gathering, scanning and web security, then cryptography, Android and cloud, and how to defend against it all.",
      page: { ...now.page, faq: [
        { q: "Is it really free?", a: "Yes. Every lesson, note and link in this course is free." },
        { q: "When do I get my certificate?", a: "When you finish 75% of the lessons, not before. Enter your name once, and your certificate is ready to download and share." },
        { q: "Can I change the name on my certificate?", a: "No. You enter it once and it stays the same on every certificate, so check the spelling." },
        { q: "Do I need experience?", a: "No. Start with the first module and go in order." },
        { q: "Do I have to buy any tools?", a: "No. Every tool you need has a free version, and each lesson links to it where there is one." },
        { q: "Where can I practise?", a: "Only in the lab you build in the course, or on systems you have written permission to test." },
        { q: "Can I skip what I already know?", a: "Yes. Open any lesson in any order. You still need 75% of them marked complete for the certificate." },
      ] },
    });
    const result = await saveProduct({ id: now.id, ...input });
    if (result !== "saved") throw new Problem(409, `Not saved: ${result}`);

    const saved = await getPublished(), site = saved ? readContent(saved) ?? complete(saved) : DEFAULTS;
    const asked = new Set(site.faq.items.map((x) => x.title));
    await publishSite(ContentInput.parse({
      ...site, links: { ...site.links, youtube: "" },
      hero: { ...site.hero, proof: [...site.hero.proof.filter((p) => !/youtube/i.test(p.label + p.href)), ...DEFAULTS.hero.proof.filter((p) => !p.href)].slice(0, 3) },
      instructor: { ...site.instructor, text: /free videos/i.test(site.instructor.text) ? "" : site.instructor.text },
      faq: { ...site.faq, items: [...site.faq.items, ...DEFAULTS.faq.items.filter((x) => !asked.has(x.title))] },
    }));
    refreshCatalog(); refreshContent();
    const left = modules.flatMap((m) => m.lessons);
    return Response.json({ before: all.length, lessons: left.length, videos: new Set(left.map((l) => l.video).filter(Boolean)).size, questions: asked.size });
  });
