/* Signs in with a code sent by email, which also resets a password. */
import { z } from "zod";
import { allow } from "@/lib/db";
import { answer, clientIp, email, Problem, read } from "@/lib/http";
import { keyedHash } from "@/lib/session";
import { checkCode } from "@/lib/store";
import { setPassword, signIn } from "@/lib/users";

const Body = z.object({
  email,
  code: z.string().trim().regex(/^\d{8}$/, "The code is 8 digits."),
  name: z.string().trim().max(80).nullish(),
  password: z.string().max(200).refine((v) => v === "" || v.length >= 8, "Use at least 8 characters for your password.").optional(),
});

/** Checks an emailed code. The same step makes a new account, and sets or replaces a password. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const body = await read(request, Body);
    if (!(await allow(`login:${clientIp(request)}`, 30, 15))) throw new Problem(429, "Too many attempts. Wait 15 minutes and try again.");
    if (!(await checkCode(body.email, keyedHash(`${body.email}:${body.code}`)))) throw new Problem(400, "That code is wrong or has expired. Request a new one if it keeps failing.");
    if (body.password) await setPassword(body.email, body.password); // first, because it signs out every session from before
    const user = await signIn({ email: body.email, provider: "Email", name: body.name ?? undefined });
    return Response.json({ ask: !user.profession });
  });
