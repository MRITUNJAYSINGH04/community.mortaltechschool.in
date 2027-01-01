/* Saves whether someone is a student or working. */
import { z } from "zod";
import { DETAILS, type Profession } from "@/lib/community";
import { answer, Problem, read, requireViewer } from "@/lib/http";
import { hasAccount } from "@/lib/session";
import { setAbout } from "@/lib/users";

const Body = z.object({ profession: z.enum(Object.keys(DETAILS) as [Profession, ...Profession[]]), detail: z.string().max(40) })
  .refine((b) => Object.hasOwn(DETAILS[b.profession], b.detail), "Choose one from the list.");

/** What somebody does, asked once after they make an account. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const viewer = await requireViewer();
    if (!hasAccount(viewer)) throw new Problem(401, "Sign in first.");
    const { profession, detail } = await read(request, Body);
    await setAbout(viewer.email, profession, detail);
    return Response.json({ ok: true });
  });
