import { z } from "zod";
import { LEVELS } from "./catalog.ts";
import { parseDrive, parseYouTube } from "./links.ts";

const title = z.string().trim().min(1, "Every module, lesson and file needs a title.").max(200, "That title is too long.");
const id = z.uuid().nullable();
const price = z.number("Enter a price.").min(1, "Prices start at 1.").max(1_000_000).multipleOf(0.01, "Use at most two decimal places.");
const lines = z.array(z.string().trim().min(1).max(200)).max(30);

/** Accepts any YouTube link and keeps only the video ID. */
export const video = z.string().max(500).transform((value, ctx) => {
  if (!value.trim()) return "";
  const found = parseYouTube(value);
  if (!found) ctx.addIssue({ code: "custom", message: `This isn't a YouTube video link: ${value.slice(0, 80)}` });
  return found ?? z.NEVER;
});

const file = z.object({
  id,
  title,
  link: z.string().max(500).transform((value, ctx) => {
    const found = parseDrive(value);
    if (!found) ctx.addIssue({ code: "custom", message: `This isn't a Google Drive file link: ${value.slice(0, 80)}` });
    return found ?? z.NEVER;
  }),
});

export const ProductInput = z.object({
  updatedAt: z.string().max(60),
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "The web address can only use lowercase letters, numbers and hyphens.").max(80),
  kind: z.enum(["course", "toolkit", "bundle"]),
  track: z.enum(["hacking", "osint", "ai"]).nullable(),
  title,
  formerly: z.string().trim().max(200),
  summary: z.string().trim().max(600, "Keep the description under 600 characters."),
  level: z.enum(LEVELS),
  thumbnail: z.string().trim().max(500).refine((v) => v === "" || (URL.canParse(v) && new URL(v).protocol === "https:"), "The thumbnail must be an https:// image link."),
  priceInr: price,
  priceUsd: price,
  pricePpp: price.nullable(),
  outcomes: lines, tools: lines, needs: lines,
  published: z.boolean(),
  includes: z.array(z.uuid()).max(50),
  modules: z.array(z.object({ id, title, handsOn: z.boolean(), lessons: z.array(z.object({ id, title, video, summary: z.string().trim().max(2000, "Keep lesson descriptions under 2,000 characters."), seconds: z.number().int().min(1).max(86_400).nullable(), preview: z.boolean(), files: z.array(file).max(20) })).max(300) })).max(100),
  files: z.array(file).max(100),
});
