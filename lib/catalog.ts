/* What a course or product is: its types, names and small sums. Used on the server and in the browser. */
export type Kind = "course" | "toolkit" | "bundle";
export type Level = "Beginner" | "Intermediate" | "Offensive/Red Team";
export type TrackId = "ai" | "agents" | "hacking" | "cyber" | "osint";
export type Format = "pdf" | "vault" | "app" | "prompts" | "code" | "image" | "video" | "music" | "doc" | "link";
export type LessonKind = "video" | "article" | "lab" | "resource";
export const LEVELS: Level[] = ["Beginner", "Intermediate", "Offensive/Red Team"];

/**
 * Set in the admin panel. With `auto`, every price abroad comes from the rupee price and the country's multiplier, and USD and ppp are ignored.
 * Without it, USD is the price everywhere outside India, and `ppp` an optional lower one for lower-income countries.
 * `fixed` is an exact price for one country, in the money that country pays in. A sale price replaces the usual one while it is set.
 * `zones` is the final price for one part of the world, in rupees. It wins over the country's multiplier.
 */
export type BasePrice = { INR: number; USD: number; ppp: number | null; saleINR?: number | null; saleUSD?: number | null; auto?: boolean; fixed?: Record<string, number>; zones?: Record<string, number> };

/** `seconds` is null until the video's length is known. `preview` means anyone may open it. `part` is the sub-section it sits in, if any. */
export type Lesson = { id: string; title: string; kind: LessonKind; part: string; seconds: number | null; ready: boolean; preview: boolean };

/** Parts of the page the admin can switch off. Everything shows unless it is listed here. */
export const PAGE_PARTS = { highlights: "Course highlights", benefits: "What you'll learn", skills: "Skills", tools: "Tools", gallery: "Gallery", about: "About the instructor", reviews: "Reviews", faq: "Questions and answers", more: "Other things you sell" } as const;
export type PagePart = keyof typeof PAGE_PARTS;
export type Question = { label: string; kind: "text" | "phone"; required: boolean };
/** What its page says and how it sells. Everyone can see all of this. What only buyers get is in Extra. */
export type PageWords = {
  /** The long description, as Markdown. */
  body?: string; button?: string; faq?: { q: string; a: string }[];
  /** A wide picture across the top of the page, a video shown instead of the thumbnail, and pictures of what's inside. */
  header?: string; video?: string; gallery?: string[];
  skills?: string[]; colour?: string; hide?: PagePart[];
  /** Shows how many people have it. Always the real number. */
  count?: boolean;
  /** IDs of other products to show at the end. */
  more?: string[];
  questions?: Question[]; terms?: string; refund?: string;
  /** Another product offered with this one at checkout, for less. */
  bump?: { id: string; percent: number; text: string };
  /** Buyers choose what to pay. The price is then the least we take. */
  anyPrice?: boolean;
  /** How many days access lasts. Without it, there is no end. */
  days?: number;
  noCertificate?: boolean;
};
export const shows = (p: { page: PageWords }, part: PagePart) => !p.page.hide?.includes(part);
/** For buyers only: live classes, what they see after paying, and their email. Never part of Product. */
export type Extra = { live?: { title: string; at: string; link: string }[]; thanks?: { text: string; link: string }; email?: { subject: string; text: string } };

/** What the public may see. Video IDs, lesson text, links and Drive IDs are deliberately not part of this type. */
export type Product = {
  id: string; slug: string; kind: Kind; format: Format | null; track: TrackId | null; title: string; formerly: string; summary: string; level: Level;
  thumbnail: string; price: BasePrice; outcomes: string[]; tools: string[]; needs: string[];
  modules: { title: string; handsOn: boolean; lessons: Lesson[] }[];
  /** Products inside a bundle. */
  /** `open` means it has a page of its own that visitors can see. */
  includes: { slug: string; title: string; open?: boolean }[];
  lessons: number;
  lessonsReady: number;
  /** Everything attached, and how many of those are links to other sites. */
  files: number;
  links: number;
  /** Modules with written lessons. Each one is also a PDF study guide. */
  guides: number;
  /** Planned, not made yet: show the plan and a waitlist, and never a price. */
  waitlist: boolean;
  /** On sale before everything in it is ready. Buyers are told so. */
  presell: boolean;
  /** Left out of the shop: only people with the link to its payment page see it. */
  hidden: boolean;
  /** Web addresses it had before. They lead to the one it has now. */
  oldSlugs: string[];
  /** What its payment page says. */
  page: PageWords;
  /** True once there is something to deliver, so it can be sold. */
  ready: boolean;
  /** The share of the lessons, in percent, that earns the certificate. */
  passPercent: number;
  /** Shown first on the home page. */
  featured: boolean;
  /** How many people have it, if its page shows that. */
  students?: number | null;
};

/** About 20 minutes of your own practice for each hands-on lesson. An estimate, and labelled as one on the site. */
export const practiceHours = (p: Product) =>
  Math.round((p.modules.reduce((n, m) => n + (m.handsOn ? m.lessons.length : 0), 0) * 20) / 60);

/** The length of every video together, once all of them are known. */
export function videoSeconds(p: Product): number | null {
  const lessons = p.modules.flatMap((m) => m.lessons).filter((l) => l.kind === "video");
  return p.kind === "course" && lessons.length > 0 && lessons.every((l) => l.seconds) ? lessons.reduce((n, l) => n + l.seconds!, 0) : null;
}

/** One line for a course card. */
export function facts(p: Product): string {
  if (p.kind !== "course") return p.summary;
  const hours = practiceHours(p);
  return [plural(p.modules.length, "module"), plural(p.lessons, "lesson"), ...(hours && !p.waitlist ? [`about ${hours} h practice`] : [])].join(", ");
}

/** Neighbouring lessons that share a sub-section, in order. Lessons without one form a group with no name. */
export function parts<L extends { part: string }>(lessons: L[]): { name: string; lessons: L[] }[] {
  const groups: { name: string; lessons: L[] }[] = [];
  for (const lesson of lessons) {
    const last = groups.at(-1);
    if (last?.name === lesson.part) last.lessons.push(lesson);
    else groups.push({ name: lesson.part, lessons: [lesson] });
  }
  return groups;
}

/** How much of a course earns the certificate, unless the admin sets another share for that course. */
export const PASS_PERCENT = 75;
/** The server checks the same numbers before it issues one. */
export const lessonsToPass = (total: number, percent: number) => Math.ceil((total * percent) / 100);
export const percentDone = (done: number, total: number) => (total ? Math.floor((done / total) * 100) : 0);

/** Everything in it is ready, so someone can start today. */
export const isOpen = (p: Pick<Product, "waitlist" | "ready" | "lessons" | "lessonsReady">) => !p.waitlist && p.ready && p.lessonsReady === p.lessons;

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
export const levelName = (level: Level) => (level === "Offensive/Red Team" ? "Advanced" : level);
/** On sale, but something in it is still to come. */
export const isPreorder = (p: Pick<Product, "presell" | "ready" | "waitlist">) => p.presell && !p.ready && !p.waitlist;
export const isFree = (p: Pick<Product, "price">) => p.price.INR === 0 && p.price.USD === 0;
export const TRACK_NAMES: Record<TrackId, string> = { ai: "AI & LLMs", agents: "Agentic Automation", hacking: "Ethical Hacking & Black Hat", cyber: "Cybersecurity", osint: "OSINT" };
export const FORMAT_NAMES: Record<Format, string> = { pdf: "PDF guide", vault: "Tool vault", app: "Web app", prompts: "Prompt pack", code: "Source code", image: "Images", video: "Video", music: "Music", doc: "Document", link: "Private link" };
export const LESSON_NAMES: Record<LessonKind, string> = { video: "Video", article: "Article", lab: "Lab", resource: "Resource" };
export const kindName = (p: Pick<Product, "kind" | "format">) => p.kind === "course" ? "Course" : p.kind === "bundle" ? "Bundle" : p.format ? FORMAT_NAMES[p.format] : "Toolkit";
