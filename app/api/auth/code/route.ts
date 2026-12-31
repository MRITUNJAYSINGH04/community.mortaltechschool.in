import { randomInt } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { allow } from "@/lib/db";
import { answer, clientIp, email, Problem, read } from "@/lib/http";
import { mailReady, sendMail, SUPPORT } from "@/lib/mail";
import { keyedHash } from "@/lib/session";
import { hasAnyCourse, saveCode } from "@/lib/store";

/** Emails a sign-in code. The reply is the same whether or not the address has a course, so it reveals nothing. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const body = await read(request, z.object({ email }));
    if (!mailReady()) throw new Problem(503, `Sign-in email isn't working right now. Write to ${SUPPORT}.`);
    if (!(await allow(`code-ip:${clientIp(request)}`, 15, 60)) || !(await allow(`code:${body.email}`, 4, 15))) throw new Problem(429, "Too many codes requested. Wait 15 minutes and try again.");
    after(async () => {
      if (!(await hasAnyCourse(body.email))) return;
      const code = String(randomInt(1_000_000)).padStart(6, "0");
      await saveCode(body.email, keyedHash(`${body.email}:${code}`));
      await sendMail(body.email, `${code} is your sign-in code`, `Your Mortal Tech School sign-in code is ${code}\n\nIt works for 10 minutes. If you didn't ask for it, ignore this email and don't share the code.`);
    });
    return Response.json({ ok: true });
  });
