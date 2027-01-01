import { after } from "next/server";
import { z } from "zod";
import { removeRule, saveRule, setRule } from "@/lib/auto-dm";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { log } from "@/lib/store";
import { runDue } from "@/lib/worker";

export const maxDuration = 300;

const bytes = (max: number) => (text: string) => new TextEncoder().encode(text).length <= max;
const Body = z.object({
  id: uuid.nullable(), name: z.string().trim().min(1, "Give it a name.").max(100), accounts: z.array(uuid).max(200), posts: z.array(z.string().regex(/^\d+$/)).max(200),
  words: z.array(z.string().trim().min(1).max(60)).max(30), replies: z.array(z.string().trim().min(1).max(300)).max(10),
  message: z.string().trim().min(1, "Write the message to send.").refine(bytes(900), "The message is too long. Instagram allows about 900 English letters, and fewer in Hindi."),
  buttons: z.array(z.object({ label: z.string().trim().min(1, "Every button needs a name.").max(20, "Button names can be up to 20 characters."), url: z.string().trim().max(1000).refine((v) => v.startsWith("https://") && URL.canParse(v), "Every button needs a link that starts with https://.") })).max(3),
}).refine((b) => bytes(1000)([b.message, ...b.buttons.map((x) => `${x.label}: ${x.url}`)].join("\n\n")), { message: "The message and its links are too long together. Use a shorter message or shorter links.", path: ["message"] });

export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    const body = await read(request, Body);
    if (!(await saveRule(body))) throw new Problem(404, "That auto DM was deleted.");
    await log(`Saved the auto DM "${body.name}"`, "");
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
