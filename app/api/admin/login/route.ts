import { cookies } from "next/headers";
import { z } from "zod";
import { allow, query } from "@/lib/db";
import { answer, clientIp, Problem, read } from "@/lib/http";
import { ADMIN_COOKIE, adminCookie, adminReady, isAdminPassword, makeAdminToken, same } from "@/lib/session";
import { log } from "@/lib/store";

const Body = z.object({ email: z.string().max(200), password: z.string().max(200) });

export const POST = (request: Request) =>
  answer(request, async () => {
    const body = await read(request, Body);
    if (!adminReady()) throw new Problem(503, "Set ADMIN_EMAIL, ADMIN_PASSWORD_HASH and JWT_SECRET first.");
    const key = `admin:${clientIp(request)}`;
    // Five tries per address, and a wider cap in case someone spreads guesses over many addresses.
    if (!(await allow(key, 5, 15)) || !(await allow("admin:all", 60, 15))) throw new Problem(429, "Too many attempts. Wait 15 minutes and try again.");
    const emailOk = same(body.email.trim().toLowerCase(), process.env.ADMIN_EMAIL!.trim().toLowerCase());
    const passwordOk = await isAdminPassword(body.password);
    if (!emailOk || !passwordOk) throw new Problem(401, "Wrong email or password.");
    await query("delete from rate_limits where key = $1", [key]);
    await log("Signed in", clientIp(request));
    (await cookies()).set(ADMIN_COOKIE, await makeAdminToken(process.env.ADMIN_EMAIL!), adminCookie);
    return Response.json({ ok: true });
  });
