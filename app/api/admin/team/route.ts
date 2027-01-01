/* The owner adds, changes or removes other admins. */
import { z } from "zod";
import { changeTeamMember, removeTeamMember, saveTeamMember } from "@/lib/admin";
import { answer, email, Problem, read, requireAdmin } from "@/lib/http";
import { SECTIONS, type Section } from "@/lib/sections";
import { isAdminEmail } from "@/lib/session";
import { log } from "@/lib/store";

const sections = z.array(z.enum(Object.keys(SECTIONS) as [Section])).min(1, "Choose at least one part they can open.");

/** Adds someone, or gives them a new password. The password is in this reply once and nowhere else. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const owner = await requireAdmin("owner");
    const body = await read(request, z.object({ email, name: z.string().trim().min(1, "Enter their name.").max(80), sections }));
    if (body.email === owner.email || isAdminEmail(body.email) || body.email === process.env.ADMIN_EMAIL?.trim().toLowerCase()) throw new Problem(422, "That is the owner's email, which can already open everything.");
    const password = await saveTeamMember(body.email, body.name, body.sections);
    await log(`Gave ${body.name} a way in to the admin panel`, body.sections.join(", "));
    return Response.json({ password }, { headers: { "Cache-Control": "no-store" } });
  });
export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("owner");
    const body = await read(request, z.object({ email, sections, active: z.boolean() }));
    if (!(await changeTeamMember(body.email, body.sections, body.active)).length) throw new Problem(404, "They aren't on the team any more.");
    await log(`Changed what ${body.email} can open`, body.active ? body.sections.join(", ") : "paused");
    return Response.json({ ok: true });
  });
export const DELETE = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("owner");
    const body = await read(request, z.object({ email }));
    await removeTeamMember(body.email);
    await log(`Removed ${body.email} from the team`, "");
    return Response.json({ ok: true });
  });
