/* Adds a video or picture to a social post from a Google Drive link. */
import { z } from "zod";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { parseDrive } from "@/lib/links";
import { addDriveLink, describeMedia, linkTo } from "@/lib/storage";

const whole = z.number().int().min(1).max(1_000_000).nullable().optional();

/** Checks the link, and gives the browser an address to look at the file with. */
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    const { link } = await read(request, z.object({ link: z.string().trim().max(1000) })), id = parseDrive(link);
    if (!id) throw new Problem(422, /\/folders\//.test(link) ? "This is a folder. Open it, and copy the link of one file." : "This isn't a Google Drive link. It starts with https://drive.google.com/file/");
    const m = await addDriveLink(id);
    return Response.json({ file: { id: m.id, name: m.name, type: m.type, size: m.size, width: null, height: null, seconds: null }, look: await linkTo(m, 3600) });
  });

export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    const { id, ...found } = await read(request, z.object({ id: uuid, width: whole, height: whole, seconds: whole }));
    await describeMedia(id, found);
    return Response.json({ ok: true });
  });
