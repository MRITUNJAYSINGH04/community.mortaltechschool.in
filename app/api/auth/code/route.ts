import { randomInt } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { allow } from "@/lib/db";
import { answer, clientIp, email, Problem, read } from "@/lib/http";
import { mailReady, sendMail, SUPPORT } from "@/lib/mail";
import { keyedHash } from "@/lib/session";
import { SITE } from "@/lib/site-url";
import { saveCode } from "@/lib/store";
import { getUser } from "@/lib/users";

/** Emails a sign-in code and a link that fills it in. It works for new and existing accounts alike, so it doesn't reveal who has one. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const body = await read(request, z.object({ email, reset: z.boolean().optional() }));
    if (!(await mailReady())) throw new Problem(503, `Sign-in email isn't working right now. Write to ${SUPPORT}.`);
    if (!(await allow(`code-ip:${clientIp(request)}`, 15, 60)) || !(await allow(`code:${body.email}:${clientIp(request)}`, 4, 15))) throw new Problem(429, "Too many codes requested. Wait 15 minutes and try again.");
    if (!(await allow(`code-ip-day:${clientIp(request)}`, 40, 24 * 60)) || !(await allow(`code-day:${body.email}:${clientIp(request)}`, 10, 24 * 60)) || !(await allow(`code-day:${body.email}`, 20, 24 * 60))) throw new Problem(429, "You've had too many codes today. Use Google, GitHub or your password, or try again tomorrow.");
    // The email plan has a daily limit. Codes leave some of it for receipts, and new addresses leave some for people who already have an account.
    const limit = Number(process.env.MAIL_DAILY_LIMIT) || 100;
    // Refused sign-ups must not use up the codes that are kept for people with an account, so they are counted first.
    if (!(await getUser(body.email)) && !(await allow("code-new", Math.floor(limit * 0.6), 24 * 60))) throw new Problem(429, "We can't send more sign-up emails today. Try Google or GitHub, or come back tomorrow.");
    if (!(await allow("code-all", Math.floor(limit * 0.85), 24 * 60))) throw new Problem(429, "We can't send more codes today. Use Google, GitHub or your password, or try again tomorrow.");
    const code = String(randomInt(100_000_000)).padStart(8, "0");
    await saveCode(body.email, keyedHash(`${body.email}:${code}`));
    const site = process.env.VERCEL_ENV === "production" ? SITE : new URL(request.url).origin;
    // The code sits after a #, which browsers never send to a server, so it stays out of logs.
    const link = `${site}/login${body.reset ? "?reset=1" : ""}#${Buffer.from(`${code}${body.email}`).toString("base64url")}`;
    const end = "Both work for 10 minutes. If you didn't ask for this, ignore the email and don't share the code.";
    after(() => body.reset
      ? sendMail(body.email, `${code} is your code to reset your password`, `Someone asked to reset the password for your Mortal Tech School account.\n\nYour code is ${code}\n\nOr open this link and choose a new password:\n${link}\n\n${end} Your old password keeps working until you choose a new one.`, "Password reset code (OTP)")
      : sendMail(body.email, `${code} is your sign-in code`, `Your Mortal Tech School sign-in code is ${code}\n\nOr open this link and press Sign in:\n${link}\n\n${end}`, "Sign-in code (OTP)"));
    return Response.json({ ok: true });
  });
