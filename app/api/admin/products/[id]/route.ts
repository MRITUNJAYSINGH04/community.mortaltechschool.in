import { z } from "zod";
import { ProductInput } from "@/lib/admin-input";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { refreshCatalog } from "@/lib/refresh";
import { deleteProduct, getForEditing, saveProduct, setPublished } from "@/lib/store";

type Context = { params: Promise<{ id: string }> };

async function idFrom({ params }: Context) {
  const id = uuid.safeParse((await params).id);
  if (!id.success) throw new Problem(404, "That product was not found.");
  return id.data;
}

export const PUT = (request: Request, context: Context) =>
  answer(request, async () => {
    await requireAdmin();
    const id = await idFrom(context);
    const result = await saveProduct({ id, ...(await read(request, ProductInput)) });
    if (result === "stale") throw new Problem(409, "This product was changed in another tab. Reload the page to get the latest version, then make your change again.");
    if (result === "slug") throw new Problem(409, "Another product already uses that web address.", { field: "slug" });
    if (result === "missing") throw new Problem(404, "This product no longer exists.");
    refreshCatalog();
    return Response.json(await getForEditing(id));
  });

export const PATCH = (request: Request, context: Context) =>
  answer(request, async () => {
    await requireAdmin();
    const { published } = await read(request, z.object({ published: z.boolean() }));
    if (!(await setPublished(await idFrom(context), published))) throw new Problem(404, "That product was not found.");
    refreshCatalog();
    return Response.json({ ok: true });
  });

export const DELETE = (request: Request, context: Context) =>
  answer(request, async () => {
    await requireAdmin();
    if (!(await deleteProduct(await idFrom(context)))) throw new Problem(409, "Students have this product, so it can't be deleted. Unpublish it instead: they keep access and nobody new can buy it.");
    refreshCatalog();
    return Response.json({ ok: true });
  });
