/* Saves one product (PUT), publishes or features it (PATCH), or deletes it (DELETE). */
import { z } from "zod";
import { ProductInput } from "@/lib/admin-input";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { refreshCatalog } from "@/lib/refresh";
import { deleteProduct, getForEditing, saveProduct, setFeatured, setPublished } from "@/lib/store";

type Context = { params: Promise<{ id: string }> };

async function idFrom({ params }: Context) {
  const id = uuid.safeParse((await params).id);
  if (!id.success) throw new Problem(404, "That product was not found.");
  return id.data;
}

export const PUT = (request: Request, context: Context) =>
  answer(request, async () => {
    await requireAdmin("courses");
    const id = await idFrom(context);
    const result = await saveProduct({ id, ...(await read(request, ProductInput, 4_000_000)) });
    if (result === "stale") throw new Problem(409, "This product was changed in another tab. Reload the page to get the latest version, then make your change again.");
    if (result === "slug") throw new Problem(409, "Another product already uses that web address.", { field: "slug" });
    if (result === "missing") throw new Problem(404, "This product no longer exists.");
    refreshCatalog();
    return Response.json(await getForEditing(id));
  });

export const PATCH = (request: Request, context: Context) =>
  answer(request, async () => {
    await requireAdmin("courses");
    const body = await read(request, z.union([z.object({ published: z.boolean() }), z.object({ featured: z.boolean() })])), id = await idFrom(context);
    if (!("published" in body ? await setPublished(id, body.published) : await setFeatured(id, body.featured))) throw new Problem(404, "That product was not found.");
    refreshCatalog();
    return Response.json({ ok: true });
  });

export const DELETE = (request: Request, context: Context) =>
  answer(request, async () => {
    await requireAdmin("courses");
    if (!(await deleteProduct(await idFrom(context)))) throw new Problem(409, "Students have this product, or someone started paying for it in the last 3 days, so it can't be deleted. Unpublish it instead: they keep access and nobody new can buy it.");
    refreshCatalog();
    return Response.json({ ok: true });
  });
