/* The check at the top of every admin page. */
import "server-only";
import { redirect } from "next/navigation";
import { currentAdmin, mayOpen } from "./admin.ts";
import type { Admin, Section } from "./sections.ts";

/** Every admin page calls this itself, so none of them relies on the proxy alone. A page that forgets to say which part it belongs to is open to the owner only. */
export async function adminPage(section: Section | "any" | "owner" = "owner"): Promise<Admin> {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  if (!mayOpen(admin, section)) redirect("/admin?closed=1");
  return admin;
}
