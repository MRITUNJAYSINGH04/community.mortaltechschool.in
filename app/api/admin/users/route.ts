/* Blocks someone, confirms their account, or gives them a new password. */
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { contact } from "@/lib/phone";
import { isAdminEmail } from "@/lib/session";
import { log, setBlocked } from "@/lib/store";
import { query } from "@/lib/db";
import { confirmAccount, setPassword } from "@/lib/users";

const gone = () => new Problem(404, "That person was not found.");

export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("people");
    const body = await read(request, z.union([z.object({ id: uuid, blocked: z.boolean() }), z.object({ id: uuid, confirm: z.literal(true) })]));
    if ("blocked" in body) { if (!(await setBlocked(body.id, body.blocked))) throw gone(); }
    else { const email = await confirmAccount(body.id); if (!email) throw gone(); await log(`Confirmed the account of ${contact(email)}`, ""); }
    return Response.json({ ok: true });
  });

/** A new password for someone who can't get in. Shown to the admin once. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const admin = await requireAdmin("people"), { id } = await read(request, z.object({ id: uuid }));
    const [user] = await query<{ email: string; team: boolean }>("select email, exists (select 1 from admins a where a.email = users.email) as team from users where id = $1", [id]);
    if (!user) throw gone();
    // Otherwise someone on the team could take over an account that opens more of this panel than their own.
    if (!admin.owner && (user.team || isAdminEmail(user.email))) throw new Problem(403, "Only the owner can change this person's password.");
    const password = randomBytes(9).toString("base64url").replace(/[-_]/g, "x");
    await setPassword(user.email, password);
    await log(`Gave ${contact(user.email)} a new password`, "");
    return Response.json({ password }, { headers: { "Cache-Control": "no-store" } });
  });
