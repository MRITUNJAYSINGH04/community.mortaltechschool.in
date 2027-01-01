/* Makes a new, unpublished product. */
import { z } from "zod";
import { answer, read, requireAdmin } from "@/lib/http";
import { createProduct } from "@/lib/store";

const Body = z.object({ kind: z.enum(["course", "toolkit", "bundle"]), format: z.enum(["pdf", "vault", "app", "prompts", "code", "image", "video", "music", "doc", "link"]).nullable(), title: z.string().trim().min(2, "Give it a title.").max(200) });

/** New products start unpublished, so nothing appears on the site until you say so. */
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("courses");
    const { kind, title, format } = await read(request, Body);
    return Response.json({ id: await createProduct(kind, title, kind === "toolkit" ? format : null) });
  });
