/* Adds, changes or removes a connected social account. */
import { z } from "zod";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { instagramAccounts, instagramPosts, SocialError, subscribe } from "@/lib/social-api";
import { openAccounts, removeAccount, saveAccount, setLimit } from "@/lib/social";
import { log } from "@/lib/store";

const said = (error: unknown): never => { throw error instanceof SocialError ? new Problem(422, error.message) : error; };

/** Adds an Instagram account with a key made in Meta's dashboard. */
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    const { token } = await read(request, z.object({ token: z.string().trim().min(20, "Paste the whole key.").max(1000).regex(/^\S+$/, "There is a space in the key. Copy it again.") }));
    const found = await instagramAccounts(token).catch(said), name = found.map((a) => a.name).join(", ").slice(0, 200);
    for (const a of found) { await saveAccount(a); await subscribe(a.externalId, token); }
    await log(`Connected ${name}`, "instagram");
    return Response.json({ name });
  });

export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    const { id, limit } = await read(request, z.object({ id: uuid, limit: z.number().int().min(1, "At least 1.").max(50, "Instagram allows 50 posts a day at most.") }));
    await setLimit(id, limit);
    return Response.json({ ok: true });
  });

export const DELETE = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    const row = await removeAccount((await read(request, z.object({ id: uuid }))).id);
    if (row) await log(`Disconnected ${row.name}`, "");
    return Response.json({ ok: true });
  });

/** An Instagram account's latest posts, to choose which ones an auto DM is for. */
export const GET = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    const id = uuid.parse(new URL(request.url).searchParams.get("id"));
    const [account] = await openAccounts([id]);
    if (account?.platform !== "instagram") throw new Problem(404, "That account isn't connected.");
    return Response.json(await instagramPosts(account, 24).catch(said));
  });
