/* Signs in with an email or phone number and a password. */
import { z } from "zod";
import { allow } from "@/lib/db";
import { answer, clientIp, Problem, read } from "@/lib/http";
import { isPhoneEmail, parsePhone, phoneEmail } from "@/lib/phone";
import { checkPassword, signIn } from "@/lib/users";

const Body = z.object({ who: z.string().trim().toLowerCase().min(3, "Enter your email or phone number.").max(200), password: z.string().min(1, "Enter your password.").max(200) });

export const POST = (request: Request) =>
  answer(request, async () => {
    const { who, password } = await read(request, Body);
    // A whole classroom can share one address, and nobody should be able to lock someone else out by typing their email.
    const phone = who.includes("@") ? null : parsePhone(who), email = phone ? phoneEmail(phone) : who;
    if (!(await allow(`password-ip:${clientIp(request)}`, 60, 15)) || !(await allow(`password:${email}:${clientIp(request)}`, 8, 15)) || !(await allow(`password:${email}`, 50, 15))) throw new Problem(429, "Too many attempts. Wait 15 minutes and try again.");
    const found = await checkPassword(email, password);
    if (!found) throw new Problem(401, "That email or phone number and password don't match. New here? Create an account.");
    const user = await signIn({ email, provider: isPhoneEmail(email) ? "Phone" : "Password", verified: found.verified });
    return Response.json({ ask: !user.profession });
  });
