import { cookies } from "next/headers";
import { answer } from "@/lib/http";
import { STUDENT_COOKIE, studentCookie } from "@/lib/session";

export const POST = (request: Request) =>
  answer(request, async () => {
    (await cookies()).set(STUDENT_COOKIE, "", { ...studentCookie, maxAge: 0 });
    return Response.json({ ok: true });
  });
