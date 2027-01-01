/* Saves, previews, publishes or throws away changes made under Appearance. */
import { cookies } from "next/headers";
import { z } from "zod";
import { PREVIEW_COOKIE } from "@/lib/content";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { refreshContent } from "@/lib/refresh";
import { adminCookie } from "@/lib/session";
import { complete } from "@/lib/site-content";
import { ContentInput, readContent } from "@/lib/site-input";
import { discardDraft, getPublished, getVersion, publishSite, saveDraft } from "@/lib/site-store";

const Body = z.object({ content: ContentInput });
const preview = async (on: boolean) => (await cookies()).set(PREVIEW_COOKIE, on ? "1" : "", { ...adminCookie, maxAge: on ? 3600 : 0 });

/** Saves a draft and shows it to this admin only. Visitors keep seeing the published version. */
export const PUT = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("site");
    await saveDraft((await read(request, Body)).content);
    await preview(true);
    return Response.json({ ok: true });
  });

/** Publishes. Every visitor gets it from their next page on, with no redeploy. */
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("site");
    const { content } = await read(request, Body);
    await publishSite(content);
    refreshContent();
    await preview(false);
    return Response.json({ content });
  });

/** Turns the preview on or off, or hands back an earlier version to edit. Nothing goes live until it's published. */
export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("site");
    const body = await read(request, z.union([z.object({ preview: z.boolean() }), z.object({ version: uuid })]));
    if ("preview" in body) { await preview(body.preview); return Response.json({ ok: true }); }
    const saved = await getVersion(body.version), content = saved && readContent(saved);
    if (!content) throw new Problem(404, "That version can't be opened any more.");
    return Response.json({ content });
  });

/** Throws the draft away and goes back to what is live. */
export const DELETE = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("site");
    await discardDraft();
    await preview(false);
    return Response.json({ content: readContent((await getPublished()) ?? {}) ?? complete(null) });
  });
