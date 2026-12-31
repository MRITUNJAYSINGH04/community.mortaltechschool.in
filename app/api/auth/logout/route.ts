import { cookies } from "next/headers";
import { answer } from "@/lib/http";
import { ADMIN_COOKIE, adminCookie, STUDENT_COOKIE, studentCookie } from "@/lib/session";

/** Ends both sessions. An admin who signs out anywhere is signed out everywhere on this browser. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const jar = await cookies();
    jar.set(ADMIN_COOKIE, "", { ...adminCookie, maxAge: 0 });
    jar.set(STUDENT_COOKIE, "", { ...studentCookie, maxAge: 0 });
    return Response.json({ ok: true });
  });
