/* Checks what Appearance sends before it is saved. */
import { z } from "zod";
import { complete, contrast, SECTIONS, type SectionId, type SiteContent } from "./site-content.ts";

const line = (max: number, name: string) => z.string().trim().max(max, `${name} can be up to ${max} characters.`);
const needed = (max: number, name: string) => line(max, name).min(1, `${name} can't be empty.`);
const colour = z.string().trim().toLowerCase().regex(/^#[0-9a-f]{6}$/, "Colours look like #00ff85.");

/** A page on this site, or a full https address. Anything else, such as javascript:, is refused. */
export const isLink = (v: string) => /^\/(?![/\\])[^\s\\]*$/.test(v) || /^#[\w-]+$/.test(v) || /^mailto:[^\s@]+@[^\s@]+$/.test(v) || (v.startsWith("https://") && !/\s/.test(v) && URL.canParse(v));
const href = z.string().trim().max(500).refine((v) => v === "" || isLink(v), "Links start with https:// or, for a page on this site, with /.");
const web = z.string().trim().max(500).refine((v) => v === "" || (v.startsWith("https://") && !/\s/.test(v) && URL.canParse(v)), "Profile links start with https://.");
const picture = z.string().trim().max(500).refine((v) => v === "" || /^\/api\/images\/[\da-f-]{36}$/.test(v) || (v.startsWith("https://") && !/[\s"'()\\]/.test(v) && URL.canParse(v)), "Pictures need an https:// link, or upload one here.");

const words = (title: string) => z.object({ title: needed(160, title), text: line(1500, "That text") });
const link = z.object({ label: line(60, "A button or link label"), href }).refine((l) => (l.label === "") === (l.href === ""), "A link needs both a label and an address, or neither.");
const fullLink = link.refine((l) => l.label !== "", "Every link needs a label and an address. Remove the empty one.");
const ids = Object.keys(SECTIONS) as [SectionId, ...SectionId[]];

const Shape = z.object({
  look: z.object({ signal: colour, second: colour, canvas: colour })
    .refine((l) => contrast(l.canvas, "#f4f6f5") >= 12, { message: "The page background has to be very dark, because the text on it is white.", path: ["canvas"] })
    .refine((l) => contrast(l.signal, l.canvas) >= 4.5, { message: "The main colour is too close to the background to read. Choose a brighter one.", path: ["signal"] })
    .refine((l) => contrast(l.second, l.canvas) >= 4.5, { message: "The second colour is too close to the background to read. Choose a brighter one.", path: ["second"] }),
  motion: z.object({ cursors: z.boolean(), speed: z.number().min(0.5).max(2), count: z.number().int().min(1).max(9), notices: z.boolean() }),
  bar: z.object({ on: z.boolean(), text: line(200, "The announcement"), label: line(60, "The announcement link"), href })
    .refine((b) => !b.on || b.text !== "", { message: "Write the announcement, or switch the bar off.", path: ["text"] })
    .refine((b) => (b.label === "") === (b.href === ""), { message: "The announcement link needs both a label and an address, or neither.", path: ["href"] }),
  menu: z.array(fullLink).max(4, "The menu has room for four links."),
  seo: words("The search title"),
  hero: words("The headline").extend({
    main: link, second: link, backdrop: z.enum(["plain", "gradient", "picture"]), from: colour, to: colour, image: picture, overlay: z.number().int().min(40, "The picture needs at least 40% shade so the text can be read.").max(95), logo: z.boolean(),
    proof: z.array(z.object({ figure: needed(12, "Each number"), label: needed(60, "Each number's label"), href })).max(3),
  }).refine((h) => h.backdrop !== "picture" || h.image !== "", { message: "Add a background picture, or choose another background.", path: ["image"] })
    .refine((h) => contrast(h.from, "#ffffff") >= 7 && contrast(h.to, "#ffffff") >= 7, { message: "Gradient colours have to be dark, because the text on them is white.", path: ["from"] }),
  sections: z.array(z.object({ id: z.enum(ids), on: z.boolean() })).length(ids.length),
  open: z.object({ title: line(160, "The featured title"), text: line(1500, "That text") }),
  steps: z.object({ title: needed(160, "The steps title"), items: z.array(words("Each step")).min(1, "Keep at least one step, or hide the section.").max(6) }),
  certificate: words("The certificate title"),
  instructor: words("The instructor heading").extend({ name: needed(80, "The instructor's name"), role: line(120, "The role"), bio: line(1500, "The bio"), photo: picture }),
  testimonials: z.object({ title: needed(160, "The reviews title"), items: z.array(z.object({ name: needed(80, "Each review's name"), role: line(100, "The role"), text: needed(800, "Each review"), link: web })).max(12) }),
  community: words("The community title").extend({ label: needed(60, "The community button") }),
  faq: words("The questions title").extend({ items: z.array(z.object({ title: needed(200, "Each question"), text: needed(2000, "Each answer") })).max(20) }),
  coursesPage: words("The courses page title"),
  communityPage: words("The community page title").extend({ points: z.array(needed(200, "Each point")).max(8) }),
  links: z.object({ email: z.email("Enter a valid contact email."), youtube: web, instagram: web, founder: web, telegram: web, students: web, professionals: web }),
  footer: z.object({ text: line(400, "The footer text"), small: line(160, "The small print"), columns: z.array(z.object({ title: needed(40, "Each footer column"), links: z.array(fullLink).max(8) })).max(2) }),
});

/** What the admin sends, checked. Unknown fields are dropped. */
export const ContentInput: z.ZodType<SiteContent> = z.unknown().transform((value) => complete(value)).pipe(Shape);

/** A stored copy, or null if it no longer fits. The site then falls back to its usual words instead of breaking. */
export const readContent = (value: unknown): SiteContent | null => { const result = ContentInput.safeParse(value); return result.success ? result.data : null; };
