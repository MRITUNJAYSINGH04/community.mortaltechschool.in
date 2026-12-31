import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, isAdminToken } from "./session.ts";

/** Every admin page calls this itself, so none of them relies on the proxy alone. */
export async function adminPage() {
  if (!(await isAdminToken((await cookies()).get(ADMIN_COOKIE)?.value))) redirect("/admin/login");
}
