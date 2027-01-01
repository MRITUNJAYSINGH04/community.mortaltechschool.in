/* What the /links page holds. */
import "server-only";
import { z } from "zod";
import { readSetting, saveSetting } from "./settings.ts";

const https = z.string().trim().max(1000).refine((v) => v.startsWith("https://") && URL.canParse(v), "Every link has to start with https://.");
const picture = z.string().trim().max(1000).refine((v) => !v || v.startsWith("/api/images/") || (v.startsWith("https://") && URL.canParse(v)), "Pictures have to be uploaded, or start with https://.");

/** The page for Instagram and LinkedIn bios, at /links. Nothing on the main site points to it. */
export const LinkPageShape = z.object({
  on: z.boolean(), title: z.string().trim().min(1, "Give the page a title.").max(80), about: z.string().trim().max(300), photo: picture,
  items: z.array(z.object({ title: z.string().trim().min(1, "Every link needs a title.").max(100), text: z.string().trim().max(200), url: https, image: picture, on: z.boolean() })).max(60),
});
export type LinkPage = z.infer<typeof LinkPageShape>;
const EMPTY: LinkPage = { on: true, title: "Mortal Tech School", about: "", photo: "", items: [] };
export const getLinkPage = async () => ({ ...EMPTY, ...(await readSetting<LinkPage>("link_page")) });
export const saveLinkPage = (page: LinkPage) => saveSetting("link_page", page);

/** WhatsApp and Telegram groups that already exist, shown on the community page. */
export const InvitesShape = z.array(z.object({ kind: z.enum(["whatsapp", "telegram"]), title: z.string().trim().min(1, "Every group needs a name.").max(100), about: z.string().trim().max(200), url: https, on: z.boolean() })
  .refine((g) => (g.kind === "whatsapp" ? /^https:\/\/(chat\.whatsapp\.com|(www\.)?whatsapp\.com|wa\.me)\//.test(g.url) : /^https:\/\/(t\.me|telegram\.me)\//.test(g.url)), "A WhatsApp link starts with https://chat.whatsapp.com/ or https://whatsapp.com/channel/. A Telegram link starts with https://t.me/.")).max(30);
export type Invite = z.infer<typeof InvitesShape>[number];
export const getInvites = async () => (await readSetting<Invite[]>("invites")) ?? [];
export const saveInvites = (list: Invite[]) => saveSetting("invites", list);
