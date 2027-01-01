/* Gives the browser a place to upload a file, then checks it arrived. */
import { z } from "zod";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { MAX_FILE, finishUpload, startUpload, storageReady } from "@/lib/storage";

const whole = z.number().int().min(1).max(1_000_000).nullable().optional();
const Body = z.object({
  name: z.string().trim().min(1).max(200).regex(/^[^\\/\x00-\x1f]+$/, "Rename the file first."),
  type: z.string().max(100).regex(/^[\w.+-]+\/[\w.+-]+$/).catch("application/octet-stream"),
  size: z.number().int().min(1, "That file is empty.").max(MAX_FILE, "Files can be up to 50 MB. For a bigger one, put it on Google Drive and paste its link."),
  width: whole, height: whole, seconds: whole, purpose: z.enum(["file", "social"]),
});

/** Gives the browser somewhere to send a file, then PATCH checks that it arrived. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const body = await read(request, Body);
    await requireAdmin(body.purpose === "social" ? "social" : "courses");
    if (!storageReady()) throw new Problem(503, "File storage isn't connected. Connect Supabase in Vercel first, or paste a Google Drive link.");
    return Response.json(await startUpload(body).catch((error: Error) => { console.error(error.message); throw new Problem(502, "The file storage didn't answer. Try again in a minute."); }));
  });

export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("any");
    const media = await finishUpload((await read(request, z.object({ id: uuid }))).id);
    if (!media) throw new Problem(409, "The file didn't arrive in one piece. Try again.");
    return Response.json({ id: media.id, name: media.name, type: media.type, size: media.size, width: media.width, height: media.height, seconds: media.seconds });
  });
