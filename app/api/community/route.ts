/* Saves the community form. */
import { z } from "zod";
import { FIELDS, PROFESSIONS, type Field, type Profession } from "@/lib/community";
import { allow } from "@/lib/db";
import { answer, clientIp, email, getViewer, Problem, read } from "@/lib/http";
import { saveMember } from "@/lib/store";

const Body = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80), email,
  phone: z.string().trim().regex(/^[+0-9 ()-]{7,24}$/, "Use only digits, spaces and + in the phone number.").optional(),
  profession: z.enum(Object.keys(PROFESSIONS) as [Profession, ...Profession[]], "Choose what you do."),
  category: z.enum(Object.keys(FIELDS) as [Field, ...Field[]]).optional(),
  website: z.string().optional(),
}).refine((b) => b.profession === "student" || b.category, { path: ["category"], message: "Choose your field." });

export const POST = (request: Request) =>
  answer(request, async () => {
    const { website, ...member } = await read(request, Body);
    if (website) return Response.json({ ok: true }); // a hidden field that only bots fill in
    if (!(await allow(`community:${clientIp(request)}`, 10, 60))) throw new Problem(429, "Too many sign-ups from here. Try again later.");
    const viewer = await getViewer();
    await saveMember(member, Boolean(viewer && !viewer.orderId && viewer.email === member.email));
    return Response.json({ ok: true });
  });
