import { cookies } from "next/headers";
import { answer } from "@/lib/http";
import { ADMIN_COOKIE, adminCookie } from "@/lib/session";

export const POST = (request: Request) =>
  answer(request, async () => {
    (await cookies()).set(ADMIN_COOKIE, "", { ...adminCookie, maxAge: 0 });
    return Response.json({ ok: true });
  });
