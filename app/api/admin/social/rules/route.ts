/* Saves, switches or deletes an Instagram auto DM, with its follow-ups. */
import { after } from "next/server";
import { z } from "zod";
import { removeRule, saveRule, setRule } from "@/lib/auto-dm";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { LONGEST_WAIT, MOST_FOLLOWUPS, TRIGGERS, type Trigger } from "@/lib/dm-text";
import { SITE } from "@/lib/site-url";
import { log } from "@/lib/store";
import { runDue } from "@/lib/worker";

export const maxDuration = 300;

const bytes = (max: number) => (text: string) => new TextEncoder().encode(text).length <= max;
/** Every button goes through our own short link, which is this long. */
const LINK = `${SITE}/go/000000000000/00`;
const words = (most: number) => z.string().trim().max(most).optional();
const message = z.string().trim().min(1, "Write the message to send.").refine(bytes(900), "The message is too long. Instagram allows about 900 English letters, and fewer in Hindi.");
const buttons = z.array(z.object({ label: z.string().trim().min(1, "Every button needs a name.").max(20, "Button names can be up to 20 characters."), url: z.string().trim().max(1000).refine((v) => v.startsWith("https://") && URL.canParse(v), "Every button needs a link that starts with https://.") })).max(3);
const fits = (b: { message: string; buttons: { label: string }[] }) => bytes(1000)([b.message, ...b.buttons.map((x) => `${x.label}: ${LINK}`)].join("\n\n"));
const TOO_LONG = { message: "The message and its buttons are too long together. Use a shorter message.", path: ["message"] };
const Body = z.object({
  id: uuid.nullable(), name: z.string().trim().min(1, "Give it a name.").max(100), trigger: z.enum(Object.keys(TRIGGERS) as [Trigger, ...Trigger[]]), scope: z.enum(["all", "chosen", "next"]),
  accounts: z.array(uuid).max(200), posts: z.array(z.string().regex(/^\d+$/)).max(200), cover: z.string().max(2000).regex(/^(https:\/\/.*)?$/),
  words: z.array(z.string().trim().min(1).max(60)).max(30), replies: z.array(z.string().trim().min(1).max(300)).max(10),
  message, buttons,
  ask_follow: z.boolean(), ask_email: z.boolean(), texts: z.object({ open: words(300), follow: words(300), email: words(300) }),
  followups: z.array(z.object({ wait: z.number().int().min(1, "Every follow-up needs a wait of at least 1 minute."), message, buttons }).refine(fits, TOO_LONG)).max(MOST_FOLLOWUPS, `You can add up to ${MOST_FOLLOWUPS} follow-ups.`).default([])
    .refine((list) => list.reduce((n, f) => n + f.wait, 0) <= LONGEST_WAIT, "All the waits together can be up to 23 hours 30 minutes, because Instagram stops us after 24 hours."),
}).refine(fits, TOO_LONG)
  .refine((b) => b.trigger === "comment" || b.scope === "all", { message: "Posts can only be chosen for comments.", path: ["scope"] })
  .refine((b) => b.scope !== "chosen" || b.posts.length > 0, { message: "Choose at least one post.", path: ["posts"] });

export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    const body = await read(request, Body);
    if (!(await saveRule(body))) throw new Problem(404, "That auto DM was deleted.");
    await log(`Saved the auto DM "${body.name}"`, "");
    after(() => runDue(30));
    return Response.json({ ok: true });
  });
export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    const { id, active } = await read(request, z.object({ id: uuid, active: z.boolean() }));
    if (!(await setRule(id, active))) throw new Problem(404, "That auto DM was deleted.");
    await log(`${active ? "Turned on" : "Turned off"} an auto DM`, id);
    if (active) after(() => runDue(30));
    return Response.json({ ok: true });
  });
export const DELETE = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    await removeRule((await read(request, z.object({ id: uuid }))).id);
    await log("Deleted an auto DM", "");
    return Response.json({ ok: true });
  });
