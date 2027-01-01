/* Saves an email on a waitlist. */
import { z } from "zod";
import { allow } from "@/lib/db";
import { answer, clientIp, email, Problem, read } from "@/lib/http";
import { saveLead } from "@/lib/store";

const Body = z.object({ email, interest: z.string().regex(/^[a-z0-9-]{1,80}$/), website: z.string().optional() });

export const POST = (request: Request) =>
  answer(request, async () => {
    const body = await read(request, Body);
    if (body.website) return Response.json({ ok: true }); // a hidden field that only bots fill in
    if (!(await allow(`lead:${clientIp(request)}`, 10, 60))) throw new Problem(429, "Too many sign-ups from here. Try again later.");
    await saveLead(body.email, body.interest);
    return Response.json({ ok: true });
  });
