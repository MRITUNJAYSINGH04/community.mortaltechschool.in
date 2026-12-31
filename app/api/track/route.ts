import { z } from "zod";
import { allow } from "@/lib/db";
import { record } from "@/lib/events";
import { answer, clientIp, getViewer, read } from "@/lib/http";
import { getCatalog } from "@/lib/region";

/** Counts a look at a course page. The browser sends the slug only; the title comes from our own catalogue. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const { slug } = await read(request, z.object({ slug: z.string().max(80) }));
    const product = (await getCatalog()).find((p) => p.slug === slug);
    const viewer = await getViewer().catch(() => null);
    if (product && (await allow(`view:${clientIp(request)}:${slug}`, 1, 30)) && (await allow(`views:${clientIp(request)}`, 60, 60)))
      await record("COURSE_VIEW", { email: viewer?.orderId === null ? viewer.email : "", id: product.id, title: product.title });
    return Response.json({ ok: true });
  });
