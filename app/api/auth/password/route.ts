import { z } from "zod";
import { allow } from "@/lib/db";
import { answer, clientIp, email, Problem, read } from "@/lib/http";
import { isPassword, signIn } from "@/lib/users";

const Body = z.object({ email, password: z.string().min(1, "Enter your password.").max(200) });

export const POST = (request: Request) =>
  answer(request, async () => {
    const body = await read(request, Body);
    if (!(await allow(`password-ip:${clientIp(request)}`, 20, 15)) || !(await allow(`password:${body.email}`, 8, 15))) throw new Problem(429, "Too many attempts. Wait 15 minutes, or sign in with an emailed code.");
    if (!(await isPassword(body.email, body.password))) throw new Problem(401, "Wrong email or password. If you haven't set a password, sign in with an emailed code.");
    const { admin } = await signIn({ email: body.email, provider: "Email" });
    return Response.json({ admin });
  });
