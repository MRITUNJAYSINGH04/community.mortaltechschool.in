export type Kind = "course" | "toolkit" | "bundle";
export type Level = "Beginner" | "Intermediate" | "Offensive/Red Team";
export type TrackId = "hacking" | "osint" | "ai";
export const LEVELS: Level[] = ["Beginner", "Intermediate", "Offensive/Red Team"];

/** Set in the admin panel. `ppp` is an optional lower USD price for lower-income countries. */
export type BasePrice = { INR: number; USD: number; ppp: number | null };

/** `seconds` is null until the video's length is known. `preview` means anyone may watch it. */
export type Lesson = { id: string; title: string; seconds: number | null; ready: boolean; preview: boolean };

/** What the public may see. Video and Drive IDs are deliberately not part of this type. */
export type Product = {
  id: string; slug: string; kind: Kind; track: TrackId | null; title: string; formerly: string; summary: string; level: Level;
  thumbnail: string; price: BasePrice; outcomes: string[]; tools: string[]; needs: string[];
  modules: { title: string; handsOn: boolean; lessons: Lesson[] }[];
  /** Products inside a bundle. */
  includes: { slug: string; title: string }[];
  lessons: number;
  lessonsReady: number;
  files: number;
  /** True once there is something to deliver, so it can be sold. */
  ready: boolean;
};

/** About 20 minutes of your own practice for each hands-on lesson. An estimate, and labelled as one on the site. */
export const practiceHours = (p: Product) =>
  Math.round((p.modules.reduce((n, m) => n + (m.handsOn ? m.lessons.length : 0), 0) * 20) / 60);

/** The length of every video together, once all of them are known. */
export function videoSeconds(p: Product): number | null {
  const lessons = p.modules.flatMap((m) => m.lessons);
  return p.kind === "course" && lessons.length > 0 && lessons.every((l) => l.seconds) ? lessons.reduce((n, l) => n + l.seconds!, 0) : null;
}

/** One line for a course card. */
export function facts(p: Product): string {
  if (p.kind !== "course") return p.summary;
  const hours = practiceHours(p);
  return [plural(p.modules.length, "module"), plural(p.lessons, "lesson"), ...(hours ? [`about ${hours} h practice`] : [])].join(", ");
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
export const levelName = (level: Level) => (level === "Offensive/Red Team" ? "Advanced" : level);
export const TRACK_NAMES: Record<TrackId, string> = { hacking: "Ethical Hacking", osint: "OSINT & Forensics", ai: "AI & LLM Security" };

/** The AI course isn't made yet. This is shown, with a waitlist, until a course on that track is published. */
export const AI_PLAN = {
  pitch: "Prompt injection, poisoned RAG and agent abuse, then how to defend against them.",
  tools: ["LLM Security", "Python"],
  outline: [
    { title: "How LLM applications fail", lessons: ["trust boundaries", "the OWASP Top 10 for LLM applications", "threat modelling a chatbot"] },
    { title: "Attacking", lessons: ["direct and indirect prompt injection", "poisoned documents in RAG", "leaking system prompts", "abusing tools and agents"] },
    { title: "Defending", lessons: ["least privilege for tools", "handling model output safely", "testing and red-team reports"] },
  ],
};
