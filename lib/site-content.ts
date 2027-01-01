/* Everything that can be changed under Appearance, with what it says until someone changes it. */
import { CHANNELS, EMAIL, INSTRUCTOR, PROOF } from "./site.ts";

/**
 * Everything on the public pages that the admin can change under Appearance, with the words the site starts with.
 * Nothing in here is secret: parts of it are sent to the visitor's browser.
 */
export type Link = { label: string; href: string };
export type Words = { title: string; text: string };
export type Quote = { name: string; role: string; text: string; link: string };
export const SECTIONS = { open: "Featured courses", steps: "How it works", certificate: "Certificate", instructor: "Instructor", testimonials: "Student reviews", community: "Community", faq: "Questions" } as const;
export type SectionId = keyof typeof SECTIONS;

export type SiteContent = {
  /** Colours as #rrggbb. */
  look: { signal: string; second: string; canvas: string };
  motion: { cursors: boolean; speed: number; count: number; notices: boolean };
  bar: { on: boolean; text: string; label: string; href: string };
  menu: Link[];
  seo: Words;
  hero: Words & { main: Link; second: Link; backdrop: "plain" | "gradient" | "picture"; from: string; to: string; image: string; overlay: number; logo: boolean; proof: { figure: string; label: string; href: string }[] };
  sections: { id: SectionId; on: boolean }[];
  open: Words;
  steps: { title: string; items: Words[] };
  certificate: Words;
  instructor: Words & { name: string; role: string; bio: string; photo: string };
  testimonials: { title: string; items: Quote[] };
  community: Words & { label: string };
  faq: Words & { items: Words[] };
  coursesPage: Words;
  communityPage: Words & { points: string[] };
  links: { email: string; youtube: string; instagram: string; founder: string; telegram: string; students: string; professionals: string };
  footer: { text: string; small: string; columns: { title: string; links: Link[] }[] };
};

export const DEFAULTS: SiteContent = {
  look: { signal: "#00ff85", second: "#cdf80a", canvas: "#050507" },
  motion: { cursors: true, speed: 1, count: 9, notices: true },
  bar: { on: false, text: "", label: "", href: "" },
  menu: [{ label: "Courses", href: "/courses" }, { label: "Products", href: "/products" }, { label: "Community", href: "/community" }],
  seo: { title: "Mortal Tech School: learn ethical hacking and AI, step by step", text: "Video courses in ethical hacking, cybersecurity and AI by Mritunjay Singh, with written notes, PDF guides and a certificate anyone can check." },
  hero: {
    title: "Learn ethical hacking and AI, step by step.", text: "Video courses by Mritunjay Singh, with written notes, PDF guides and a certificate anyone can check. No experience needed.",
    main: { label: "See all courses", href: "/courses" }, second: { label: "Join the community", href: "/community" },
    backdrop: "plain", from: "#062b1a", to: "#050507", image: "", overlay: 70, logo: true, proof: PROOF,
  },
  sections: (Object.keys(SECTIONS) as SectionId[]).map((id) => ({ id, on: true })),
  open: { title: "", text: "" },
  steps: {
    title: "How it works",
    items: [
      { title: "Pick a course", text: "Read the full lesson list first. Then sign in with your email and start." },
      { title: "Watch and practise", text: "Short videos with written notes, commands to try and a PDF guide for each module." },
      { title: "Get your certificate", text: "Finish 75% of the lessons and your certificate is made for you, with its own page on this site." },
    ],
  },
  certificate: { title: "A certificate anyone can check", text: "" },
  instructor: { title: "Who teaches here", text: "", name: INSTRUCTOR.name, role: INSTRUCTOR.role, bio: INSTRUCTOR.bio, photo: "" },
  testimonials: { title: "What students say", items: [] },
  community: { title: "Join our free community", text: "For students, developers, creators and founders, on WhatsApp and Telegram. Be the first to hear about workshops, courses and new lessons.", label: "Join the community" },
  faq: {
    title: "Questions", text: "Something else? Write to",
    items: [
      { title: "I'm a complete beginner. Where do I start?", text: "With the Ethical Hacking Masterclass if you want to test systems: it starts with a safe lab on your own computer and assumes no coding." },
      { title: "What computer do I need?", text: "For the hacking courses, one that can run a virtual machine: 8 GB of memory works and 16 GB is comfortable. For everything else, any computer with a browser. You can watch lessons on a phone, but you'll need a computer to practise." },
      { title: "Is this legal?", text: "Yes, on systems you own or have written permission to test. Every lab runs on your own machine. Testing anything else without permission is a crime in most countries, and we don't help with it." },
      { title: "What is the certificate worth?", text: "It shows you finished the share of the course that its page asks for, usually 75%, and anyone can check it on our site. It's not an industry certification such as CEH, Security+ or OSCP, and we don't claim it is." },
      { title: "Will this get me a job?", text: "We can't promise that, and you should be wary of anyone who does. You'll finish with skills you can show: a lab you built, reports you wrote and findings you can explain." },
      { title: "When do I get my certificate?", text: "When you finish 75% of the course, not before. Enter your name once, and it's ready to download and share." },
      { title: "How can an employer check my certificate?", text: "They scan the code on it, or type its number at the bottom of any page here. They'll see your name and the course you completed." },
      { title: "What do I get with the masterclass?", text: "Every lesson with its notes and links, and a certificate anyone can check when you finish 75% of it." },
      { title: "How long does it take?", text: "The masterclass has about 18 hours of video, and practice takes longer. There's no deadline, so go at your own speed." },
      { title: "Do I have to buy any tools?", text: "No. Every tool you need has a free version, and the lessons link to the official pages." },
      { title: "Will my progress be saved?", text: "Yes. Sign in with the same account on any device and carry on where you stopped." },
      { title: "I'm stuck. Who can I ask?", text: "Ask in our free community, or write to us by email." },
      { title: "Can I get a refund?", text: "Sales are final once you have access, because everything opens at once. If you were charged twice, or paid and didn't get access, email us and we'll put it right." },
    ],
  },
  coursesPage: { title: "Courses", text: "Open a course to read its full lesson list before you start." },
  communityPage: {
    title: "Join our community", text: "Visual Virtuoso is our free community for students, developers, creators and founders, on WhatsApp and Telegram.",
    points: ["News about workshops, new courses and new lessons", "A WhatsApp channel for students, and another for people at work", "Mritunjay's Telegram channel, for updates and resources"],
  },
  links: { email: EMAIL, youtube: "", instagram: CHANNELS.instagram.href, founder: CHANNELS.founder.href, telegram: CHANNELS.telegram.href, students: CHANNELS.students.href, professionals: CHANNELS.professionals.href },
  footer: {
    text: "Cybersecurity and AI courses by Mritunjay Singh. Practise only on systems you own or have written permission to test.", small: "Mortal Tech School.",
    columns: [
      { title: "Learn", links: [{ label: "All courses", href: "/courses" }, { label: "Free cheat sheet", href: "/toolkit" }, { label: "My learning", href: "/dashboard" }, { label: "Community", href: "/community" }, { label: "Verify a certificate", href: "/verify" }] },
      { title: "Help", links: [{ label: "Questions", href: "/#faq" }, { label: "Refunds", href: "/policies#refunds" }, { label: "Privacy", href: "/policies#privacy" }, { label: "Terms", href: "/policies#terms" }] },
    ],
  },
};

/** Fills in whatever a saved copy doesn't have yet, so a setting added later starts with its usual value. */
export function complete(saved: unknown): SiteContent {
  const from = (saved && typeof saved === "object" ? saved : {}) as Record<string, unknown>;
  const merged = Object.fromEntries(Object.entries(DEFAULTS).map(([key, usual]) => {
    const value = from[key];
    if (Array.isArray(usual)) return [key, Array.isArray(value) ? value : usual];
    return [key, value && typeof value === "object" ? { ...usual, ...value } : usual];
  })) as SiteContent;
  const known = merged.sections.filter((s, i, all) => s && Object.hasOwn(SECTIONS, s.id) && all.findIndex((x) => x?.id === s.id) === i);
  return { ...merged, sections: [...known, ...DEFAULTS.sections.filter((s) => !known.some((k) => k.id === s.id))] };
}

/** "@mortaltechschool" from a profile link, for showing next to its icon. */
export function handleOf(href: string): string {
  if (!URL.canParse(href)) return href;
  const { pathname, hostname } = new URL(href);
  const last = pathname.split("/").filter(Boolean).at(-1) ?? hostname;
  return last.startsWith("@") || hostname.endsWith("t.me") ? last : `@${last}`;
}

/** The places people can follow the school, in the order we show them. Empty links are left out. */
export const socials = ({ links }: SiteContent) =>
  ([["youtube", "YouTube", links.youtube], ["instagram", "Instagram", links.instagram], ["instagram", "Mritunjay on Instagram", links.founder], ["telegram", "Telegram", links.telegram]] as const)
    .filter(([, , href]) => href).map(([icon, name, href]) => ({ icon, name, href, handle: handleOf(href) }));

/* ---------- Colours ---------- */

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const light = (hex: string) => {
  const [r, g, b] = channels(hex).map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
/** 1 to 21, as in the WCAG rules. 4.5 is the least for ordinary text. */
export const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
const mix = (hex: string, other: string, share: number) => `#${channels(hex).map((c, i) => Math.round(c + (channels(other)[i]! - c) * share).toString(16).padStart(2, "0")).join("")}`;

/** The chosen colours as CSS, with the lighter and darker steps worked out. Empty for the usual ones, which globals.css already has. */
export function themeCss({ signal, second, canvas }: SiteContent["look"]): string {
  const usual = DEFAULTS.look, set: string[] = [];
  if (signal !== usual.signal) set.push(`--color-signal:${signal}`, `--color-mint:${mix(signal, "#ffffff", 0.31)}`, `--color-ok:${mix(signal, "#ffffff", 0.31)}`, `--signal-edge:${mix(signal, "#000000", 0.38)}`);
  if (second !== usual.second) set.push(`--color-ai:${second}`);
  if (canvas !== usual.canvas) set.push(`--color-canvas:${canvas}`, `--color-surface:${mix(canvas, "#ffffff", 0.022)}`, `--color-raised:${mix(canvas, "#ffffff", 0.055)}`);
  return set.length ? `:root{${set.join(";")}}` : "";
}
