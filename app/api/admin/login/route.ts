/* Signs an admin in with an email and password. */
import { cookies } from "next/headers";
import { z } from "zod";
import { allow, query } from "@/lib/db";
import { answer, clientIp, Problem, read } from "@/lib/http";
import { ADMIN_COOKIE, adminCookie, adminReady, isAdminPassword, KNOWN_COOKIE, keyedHash, makeAdminToken, same } from "@/lib/session";
import { teamSignIn } from "@/lib/admin";
import { log } from "@/lib/store";

const Body = z.object({ email: z.string().max(200), password: z.string().max(200) });

export const POST = (request: Request) =>
  answer(request, async () => {
    const body = await read(request, Body);
    const key = `admin:${clientIp(request)}`, email = body.email.trim().toLowerCase(), jar = await cookies(), known = keyedHash(`known:${email}`);
    // Five tries per address, and a wider cap in case someone spreads guesses over many addresses. That wider cap never shuts out a browser this person has signed in from before.
    if (!(await allow(key, 5, 15)) || (!same(jar.get(KNOWN_COOKIE)?.value ?? "", known) && !(await allow("admin:all", 60, 15)))) throw new Problem(429, "Too many attempts. Wait 15 minutes and try again.");
    const owner = adminReady() && same(email, process.env.ADMIN_EMAIL!.trim().toLowerCase());
    const team = owner ? null : await teamSignIn(email, body.password);
    if (owner ? !(await isAdminPassword(body.password)) : !team) throw new Problem(401, "Wrong email or password.");
    await query("delete from rate_limits where key = $1", [key]);
    await log("Signed in", clientIp(request), undefined, email);
    jar.set(KNOWN_COOKIE, known, { ...adminCookie, maxAge: 400 * 86_400 });
    jar.set(ADMIN_COOKIE, await makeAdminToken(owner ? process.env.ADMIN_EMAIL! : email, team ?? undefined), adminCookie);
    return Response.json({ ok: true });
  });
