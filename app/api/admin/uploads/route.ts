/* Gives the browser a place to upload a file, then checks it arrived. */
import { z } from "zod";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { MAX_FILE, MAX_VIDEO, dropUnused, finishUpload, getMedia, linkTo, startUpload, storageReady } from "@/lib/storage";

const whole = z.number().int().min(1).max(1_000_000).nullable().optional();
const Body = z.object({
  name: z.string().trim().min(1).max(200).regex(/^[^\\/\x00-\x1f]+$/, "Rename the file first."),
  type: z.string().max(100).regex(/^[\w.+-]+\/[\w.+-]+$/).catch("application/octet-stream"),
  size: z.number().int().min(1, "That file is empty."),
  width: whole, height: whole, seconds: whole, purpose: z.enum(["file", "social"]),
}).refine((f) => f.size <= (f.purpose === "social" && f.type.startsWith("video/") ? MAX_VIDEO : MAX_FILE), { error: (issue) => (issue.input as { purpose: string }).purpose === "social" ? "Videos can be up to 500 MB, and pictures up to 50 MB." : "Files can be up to 50 MB. For a bigger one, put it on Google Drive and paste its link." });

/** Gives the browser somewhere to send a file, then PATCH checks that it arrived. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const body = await read(request, Body);
    await requireAdmin(body.purpose === "social" ? "social" : "courses");
    if (!storageReady()) throw new Problem(503, "File storage isn't connected. Connect Supabase in Vercel first, or paste a Google Drive link.");
    return Response.json(await startUpload(body, new URL(request.headers.get("origin") ?? request.url).origin).catch((error: Error) => { if (error instanceof Problem) throw error; console.error(error.message); throw new Problem(502, "The file storage didn't answer. Try again in a minute."); }));
  });

export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("any");
    const media = await finishUpload((await read(request, z.object({ id: uuid }))).id);
    if (!media) throw new Problem(409, "The file didn't arrive in one piece. Try again.");
    return Response.json({ id: media.id, name: media.name, type: media.type, size: media.size, width: media.width, height: media.height, seconds: media.seconds });
  });

/** An address to look at a file that was added earlier. */
export const GET = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    const media = await getMedia(uuid.parse(new URL(request.url).searchParams.get("id")));
    if (!media || media.purpose !== "social") throw new Problem(404, "That file is gone.");
    return Response.json({ look: await linkTo(media, 3600) });
  });

/** Frees the room of a file that was taken out of a post again. */
export const DELETE = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    await dropUnused((await read(request, z.object({ id: uuid }))).id);
    return Response.json({ ok: true });
  });
