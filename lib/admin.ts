import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { query } from "./db.ts";
import { allows, isSection, type Admin, type Section } from "./sections.ts";
import { ADMIN_COOKIE, hashPassword, isAdminPassword, readAdminToken, stampOf } from "./session.ts";

type Row = { email: string; name: string; hash: string; sections: string[]; active: boolean };
const find = async (email: string) => (await query<Row>("select email, name, hash, sections, active from admins where email = $1 and active", [email]))[0];

/** Who is using the admin panel. A team member is looked up each time, so removing one, or changing what they can open, works at once. */
export async function currentAdmin(): Promise<Admin | null> {
  const token = await readAdminToken((await cookies()).get(ADMIN_COOKIE)?.value);
  if (!token) return null;
  if (!token.team) return { email: token.email, name: "", owner: true, sections: [] };
  const row = await find(token.email);
  if (!row || stampOf(row.hash) !== token.team) return null;
  return { email: row.email, name: row.name, owner: false, sections: row.sections.filter(isSection) };
}

export const mayOpen = (admin: Admin | null, section: Section | "any" | "owner") => admin !== null && allows(admin, section);

/* ---------- The team ---------- */

export type TeamMember = { email: string; name: string; sections: Section[]; active: boolean; created_at: Date; last_login: Date | null };
export const listTeam = () => query<TeamMember>("select email, name, sections, active, created_at, last_login from admins order by created_at");

/** A password that is easy to read out and too long to guess. Shown once, and only its hash is kept. */
const newPassword = () => randomBytes(12).toString("base64url").replace(/[-_]/g, "x").match(/.{4}/g)!.join("-");

/** Adds someone, or gives them a new password, which also signs them out everywhere. */
export async function saveTeamMember(email: string, name: string, sections: Section[]): Promise<string> {
  const password = newPassword();
  await query(
    "insert into admins (email, name, hash, sections) values ($1, $2, $3, $4::jsonb) on conflict (email) do update set name = excluded.name, hash = excluded.hash, sections = excluded.sections, active = true",
    [email, name, await hashPassword(password), JSON.stringify(sections)]);
  return password;
}
export const changeTeamMember = (email: string, sections: Section[], active: boolean) => query("update admins set sections = $2::jsonb, active = $3 where email = $1 returning email", [email, JSON.stringify(sections), active]);
export const removeTeamMember = (email: string) => query("delete from admins where email = $1 returning email", [email]);

/** The stamp to put in their cookie, or null if the email or password is wrong. */
export async function teamSignIn(email: string, password: string): Promise<string | null> {
  const row = await find(email);
  // Do the same work when there is nobody, so the time taken doesn't show who is on the team.
  const right = await isAdminPassword(password, row?.hash ?? "pbkdf2:600000:AAAAAAAAAAAAAAAAAAAAAA:AAAA");
  if (!row || !right) return null;
  await query("update admins set last_login = now() where email = $1", [email]);
  return stampOf(row.hash);
}
/** For someone on the team who has signed in to the site with an account that proves their email. */
export const teamStamp = async (email: string) => { const row = await find(email); return row ? stampOf(row.hash) : null; };
