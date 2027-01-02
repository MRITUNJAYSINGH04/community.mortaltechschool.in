/* Makes an account with an email or phone number and a password. */
import { z } from "zod";
import { allow } from "@/lib/db";
import { answer, clientIp, email as emailShape, Problem, read } from "@/lib/http";
import { parsePhone, phoneEmail } from "@/lib/phone";
import { createAccount, signIn } from "@/lib/users";

const Body = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  who: z.string().trim().min(3, "Enter your email or phone number.").max(200),
  password: z.string().min(8, "Use at least 8 characters for your password.").max(200),
  website: z.string().optional(),
});

/** Makes an account with no code to enter. What such an account can open is explained in lib/session.ts. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const body = await read(request, Body);
    if (body.website) return Response.json({ ok: true }); // a hidden field that only bots fill in
    const isEmail = body.who.includes("@"), phone = isEmail ? null : parsePhone(body.who);
    if (!isEmail && !phone) throw new Problem(400, "Enter an email address, or a phone number with its country code.");
    const typed = emailShape.safeParse(body.who), email = phone ? phoneEmail(phone) : typed.data;
    if (!email) throw new Problem(400, "Enter a valid email address.");
    if (!(await allow(`signup:${clientIp(request)}`, 60, 60))) throw new Problem(429, "Too many new accounts from here. Try again in an hour.");
    const result = await createAccount(email, body.password, phone);
    if (result === "taken") throw new Problem(409, `That ${phone ? "phone number" : "email"} already has an account. Sign in instead.`);
    if (result === "google") throw new Problem(409, "That email already has an account without a password. Sign in the way you did before, or write to us.");
    const user = await signIn({ email, provider: phone ? "Phone" : "Password", name: body.name, verified: phone !== null });
    return Response.json({ ask: !user.profession });
  });
