/* Saves or deletes a community. */
import { z } from "zod";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { GROUP_KINDS } from "@/lib/group-links";
import { removeGroup, saveGroup } from "@/lib/groups";
import { log } from "@/lib/store";

const url = z.string().trim().max(1000).refine((v) => v.startsWith("https://") && URL.canParse(v), "Links have to start with https://.");
const Body = z.object({
  id: uuid.nullable(), title: z.string().trim().min(2, "Give it a name.").max(100), about: z.string().trim().max(1000), published: z.boolean(), access: z.enum(["open", "buyers"]), productId: uuid.nullable(),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "The web address can only have small letters, numbers and dashes.").max(60),
  cover: z.string().trim().max(1000).refine((v) => !v || v.startsWith("/api/images/") || v.startsWith("https://")),
  links: z.array(z.object({ kind: z.enum(Object.keys(GROUP_KINDS) as [keyof typeof GROUP_KINDS]), label: z.string().trim().max(60), url })).max(20),
  channels: z.array(z.object({ id: uuid.nullable(), name: z.string().trim().min(1, "Every channel needs a name.").max(50), topic: z.string().trim().max(200), locked: z.boolean(), telegram: z.string().regex(/^-?\d+$/).nullable() })).min(1, "Add at least one channel.").max(30),
});
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("people");
    const body = await read(request, Body), result = await saveGroup(body);
    if (result === "slug") throw new Problem(409, "Another community already uses that web address.");
    if (result === "missing") throw new Problem(404, "This community was deleted.");
    await log(`Saved the community ${body.title}`, "");
    return Response.json({ ok: true });
  });
export const DELETE = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("people");
    const row = await removeGroup((await read(request, z.object({ id: uuid }))).id);
    if (row) await log(`Deleted the community ${row.title}`, "");
    return Response.json({ ok: true });
  });
