/* Checks everything the product editor sends before it is saved. */
import { z } from "zod";
import { LEVELS, PAGE_PARTS, type PagePart } from "./catalog.ts";
import { ZONES } from "./pricing.ts";
import { parseDrive, parseVideo, parseWeb } from "./links.ts";

const title = z.string().trim().min(1, "Every module, lesson and file needs a title.").max(200, "That title is too long.");
const id = z.uuid().nullable();
const price = z.number("Enter a price, or 0 for free.").min(0, "Prices can't be below 0.").max(1_000_000).multipleOf(0.01, "Use at most two decimal places.");
const sale = price.min(1, "Sale prices start at 1. To give something away, set both prices to 0.").nullable();
const picture = z.string().trim().max(500).refine((v) => v === "" || /^\/api\/images\/[\da-f-]{36}$/.test(v) || (URL.canParse(v) && new URL(v).protocol === "https:"), "Pictures must be an https:// link, or one you upload here.");
const lines = z.array(z.string().trim().min(1).max(200, "One of the lines is too long. Keep each under 200 letters.")).max(30, "A list can have up to 30 lines. Take a few out.");

/** Turns a pasted link into the short form we store, or explains what is wrong with it. */
const link = (parse: (value: string) => string | null, problem: string) =>
  z.string().max(1000).transform((value, ctx) => {
    if (!value.trim()) return "";
    const found = parse(value);
    if (!found) ctx.addIssue({ code: "custom", message: `${problem}: ${value.slice(0, 80)}` });
    return found ?? z.NEVER;
  });

export const video = link(parseVideo, "This isn't a YouTube, Vimeo, Google Drive or MP4 link");
const web = link(parseWeb, "Links must start with https://");
const file = z.object({ id, title, link: link((v) => (/^upload:[\da-f-]{36}$/.test(v.trim()) ? v.trim() : null) ?? parseDrive(v) ?? (/(drive|docs)\.google\.com/.test(v) ? null : parseWeb(v)), "This isn't a Google Drive file or an https:// link").refine((v) => v !== "", "Every file needs a link.") });

const lesson = z.object({
  id, title, kind: z.enum(["video", "article", "lab", "resource"]), part: z.string().trim().max(200), video, link: web,
  summary: z.string().trim().max(2000, "Keep lesson descriptions under 2,000 characters."), body: z.string().trim().max(30_000, "Keep lesson text under 30,000 characters."),
  seconds: z.number().int().min(1).max(86_400).nullable(), preview: z.boolean(), files: z.array(file).max(20),
});

export const ProductInput = z.object({
  updatedAt: z.string().max(60),
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "The web address can only use lowercase letters, numbers and hyphens.").max(80),
  kind: z.enum(["course", "toolkit", "bundle"]),
  format: z.enum(["pdf", "vault", "app", "prompts", "code", "image", "video", "music", "doc", "link"]).nullable(),
  track: z.enum(["ai", "agents", "hacking", "cyber", "osint"]).nullable(),
  title,
  formerly: z.string().trim().max(200),
  summary: z.string().trim().max(600, "Keep the description under 600 characters."),
  level: z.enum(LEVELS),
  thumbnail: picture,
  priceInr: price, priceUsd: price, pricePpp: price.min(1).nullable(), saleInr: sale, saleUsd: sale,
  waitlist: z.boolean(),
  passPercent: z.number("Enter how much of the course earns the certificate.").int("Use a whole percent for the certificate.").min(1, "The certificate needs at least 1% of the course.").max(100, "The certificate can't need more than 100% of the course."),
  featured: z.boolean(), presell: z.boolean(), hidden: z.boolean(), autoPrice: z.boolean(),
  fixed: z.record(z.string().regex(/^[A-Z]{2}$/, "Countries are two letters, such as US."), z.number().min(1, "A country's own price starts at 1.").max(10_000_000)).refine((v) => Object.keys(v).length <= 60, "That's too many countries."),
  zonePrices: z.partialRecord(z.enum(Object.keys(ZONES) as [string, ...string[]]), z.number().min(1, "A price for one part of the world starts at 1.").max(10_000_000)),
  extra: z.object({
    live: z.array(z.object({ title: z.string().trim().min(1, "Every live class needs a title.").max(150), at: z.iso.datetime({ offset: true, error: "Every live class needs a date and time." }), link: web })).max(50).optional(),
    thanks: z.object({ text: z.string().trim().max(1000), link: web }).optional(),
    email: z.object({ subject: z.string().trim().max(150), text: z.string().trim().max(3000) }).optional(),
  }),
  page: z.object({
    video: video.optional(), gallery: z.array(picture).max(10, "Up to 10 pictures fit.").optional(), skills: lines.optional(), colour: z.string().regex(/^#[0-9a-f]{6}$/i).or(z.literal("")).optional(),
    hide: z.array(z.enum(Object.keys(PAGE_PARTS) as [PagePart, ...PagePart[]])).optional(), count: z.boolean().optional(), more: z.array(z.uuid()).max(6, "Up to 6 other products fit.").optional(),
    questions: z.array(z.object({ label: z.string().trim().min(1, "Every checkout question needs its words.").max(150), kind: z.enum(["text", "phone"]), required: z.boolean() })).max(8).optional(),
    terms: z.string().trim().max(10_000).optional(), refund: z.string().trim().max(10_000).optional(),
    bump: z.object({ id: z.uuid("Choose the add-on product."), percent: z.number().int("Use a whole percent.").min(0).max(95), text: z.string().trim().max(200) }).optional(),
    anyPrice: z.boolean().optional(), days: z.number().int("Use whole days.").min(1, "Access lasts at least 1 day.").max(3650).optional(), noCertificate: z.boolean().optional(),
    body: z.string().trim().max(20_000, "Keep the description under 20,000 characters.").optional(), button: z.string().trim().max(40, "Keep the button under 40 characters.").optional(), header: picture.optional(),
    faq: z.array(z.object({ q: z.string().trim().min(1, "Every question needs its words.").max(200), a: z.string().trim().min(1, "Every question needs an answer.").max(2000) })).max(30).optional() }),
  outcomes: lines, tools: lines, needs: lines,
  published: z.boolean(),
  includes: z.array(z.uuid()).max(50),
  modules: z.array(z.object({ id, title, handsOn: z.boolean(), lessons: z.array(lesson).max(300) })).max(100),
  files: z.array(file).max(100),
})
  .refine((p) => (p.priceInr === 0) === (p.priceUsd === 0), { message: "To make this free, set both prices to 0. Otherwise both need a price.", path: ["priceUsd"] })
  .refine((p) => (p.priceInr === 0 || p.priceInr >= 1) && (p.priceUsd === 0 || p.priceUsd >= 1), { message: "A price has to be at least 1, or 0 for free.", path: ["priceUsd"] })
  .refine((p) => (p.saleInr ?? 0) < Math.max(p.priceInr, 0.01) && (p.saleUsd ?? 0) < Math.max(p.priceUsd, 0.01), { message: "A sale price has to be lower than the usual price.", path: ["saleInr"] });
