/* Reads YouTube comments and videos, answers comments, and starts an upload. */
import { z } from "zod";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { openAccounts, setProblem, type OpenAccount } from "@/lib/social";
import { SocialError } from "@/lib/social-api";
import { fitsYouTube, LONG_DESCRIPTION } from "@/lib/social-rules";
import { log } from "@/lib/store";
import { youtubeAll, youtubeComments, youtubeHide, youtubeReply, youtubeStart, youtubeVideos } from "@/lib/youtube";

export const maxDuration = 60;

async function channel(id: string): Promise<OpenAccount> {
  const [a] = await openAccounts([id]);
  if (a?.platform !== "youtube") throw new Problem(404, "That channel isn't connected.");
  return a;
}
/** Runs something on YouTube, and passes on what YouTube said if it refused. */
async function ask<T>(a: OpenAccount, run: () => Promise<T>): Promise<T> {
  try { return await run(); } catch (error) {
    if (!(error instanceof SocialError)) throw error;
    if (error.account) await setProblem(a.id, "Connect this account again.");
    throw new Problem(422, error.message);
  }
}

/** The channel's newest comments, its latest videos, or all of its videos for the course editor. */
export const GET = (request: Request) =>
  answer(request, async () => {
    const asked = new URL(request.url).searchParams, what = asked.get("what");
    await requireAdmin(what === "all" ? "courses" : "social"); // every video, for the course editor
    const a = await channel(uuid.parse(asked.get("id")));
    return Response.json(await ask<unknown>(a, () => (what === "all" ? youtubeAll(a) : what === "videos" ? youtubeVideos(a) : youtubeComments(a))), { headers: { "Cache-Control": "no-store" } });
  });

const comment = z.string().regex(/^[\w.-]{5,120}$/);
const clean = (most: number, what: string) => z.string().trim().max(most, `The ${what} can be up to ${most.toLocaleString("en")} characters.`).regex(/^[^<>]*$/, `YouTube doesn't allow < or > in the ${what}.`);
const Upload = z.object({
  act: z.literal("upload"), id: uuid, title: clean(100, "title").min(1, "Give the video a title."), description: clean(5000, "description").refine(fitsYouTube, LONG_DESCRIPTION),
  // YouTube counts a tag with a space in it as two longer, and a comma after each.
  tags: z.array(z.string().trim().min(1).max(100).regex(/^[^<>,]*$/)).max(60).refine((tags) => tags.reduce((n, t) => n + t.length + (t.includes(" ") ? 3 : 1), 0) <= 500, "The tags are too long together. YouTube allows 500 characters."),
  privacy: z.enum(["public", "unlisted", "private"]), altered: z.boolean(), notify: z.boolean(),
  publishAt: z.iso.datetime({ offset: true }).nullable().refine((at) => !at || Date.parse(at) > Date.now() + 60_000, "Choose a time that is still to come."),
  size: z.number().int().min(1).max(256 * 1024 ** 3), type: z.string().regex(/^(video\/[\w.+-]+|application\/octet-stream)$/, "Choose a video file."),
});
const Body = z.discriminatedUnion("act", [
  z.object({ act: z.literal("reply"), id: uuid, comment, text: z.string().trim().min(1, "Write a reply.").max(2000) }),
  z.object({ act: z.literal("hide"), id: uuid, comment }),
  Upload,
]);

export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    const body = await read(request, Body), a = await channel(body.id);
    if (body.act === "reply") {
      const id = await ask(a, () => youtubeReply(a, body.comment, body.text));
      await log("Answered a YouTube comment", a.name);
      return Response.json({ id });
    }
    if (body.act === "hide") {
      await ask(a, () => youtubeHide(a, body.comment));
      await log("Removed a YouTube comment", a.name);
      return Response.json({ ok: true });
    }
    // YouTube lets the browser send the file only from the address that opened the upload.
    const address = await ask(a, () => youtubeStart(a, body, request.headers.get("origin") ?? new URL(request.url).origin));
    await log(`Started uploading "${body.title}" to YouTube`, a.name);
    return Response.json({ address });
  });
