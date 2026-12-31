import { cookies } from "next/headers";
import { z } from "zod";
import { allow } from "@/lib/db";
import { answer, clientIp, email, Problem, read } from "@/lib/http";
import { keyedHash, makeStudentToken, STUDENT_COOKIE, studentCookie } from "@/lib/session";
import { checkCode } from "@/lib/store";

const Body = z.object({ email, code: z.string().trim().regex(/^\d{6}$/, "The code is 6 digits.") });

export const POST = (request: Request) =>
  answer(request, async () => {
    const body = await read(request, Body);
    if (!(await allow(`login:${clientIp(request)}`, 30, 15))) throw new Problem(429, "Too many attempts. Wait 15 minutes and try again.");
    if (!(await checkCode(body.email, keyedHash(`${body.email}:${body.code}`)))) throw new Problem(400, "That code is wrong or has expired. Request a new one if it keeps failing.");
    (await cookies()).set(STUDENT_COOKIE, await makeStudentToken({ email: body.email, orderId: null }), studentCookie);
    return Response.json({ ok: true });
  });
