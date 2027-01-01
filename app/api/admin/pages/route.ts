/* Makes a product from the short form, and returns its link. */
import { z } from "zod";
import { ProductInput } from "@/lib/admin-input";
import type { Format } from "@/lib/catalog";
import { query } from "@/lib/db";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { refreshCatalog } from "@/lib/refresh";
import { createProduct, getForEditing, saveProduct } from "@/lib/store";

const shape = ProductInput.shape;
const Body = z.object({
  id: uuid.nullable(), title: z.string().trim().min(2, "Give it a title.").max(200), format: shape.format, pack: z.boolean(), thumbnail: shape.thumbnail, summary: shape.summary, page: shape.page,
  priceInr: shape.priceInr, saleInr: shape.saleInr, files: shape.files, includes: shape.includes, hidden: z.boolean(),
}).refine((b) => b.priceInr >= 1, { message: "Enter a price of at least ₹1.", path: ["priceInr"] })
  .refine((b) => (b.pack ? b.includes.length > 0 : b.files.length > 0), { message: "Add at least one file or link, so buyers get something.", path: ["files"] })
  .refine((b) => (b.saleInr ?? 0) < b.priceInr, { message: "The price after the discount has to be lower.", path: ["saleInr"] });

/** The short way to sell something: one form, and it comes back with a link to share. The full editor works on the same product. */
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("courses");
    const body = await read(request, Body);
    const id = body.id ?? (await createProduct(body.pack ? "bundle" : "toolkit", body.title, body.pack ? null : ((body.format ?? "link") as Format)));
    const now = await getForEditing(id);
    if (!now) throw new Problem(404, "This product no longer exists.");
    const result = await saveProduct({
      ...now, title: body.title, format: body.pack ? null : body.format, thumbnail: body.thumbnail, summary: body.summary, page: body.page, priceInr: body.priceInr, saleInr: body.saleInr, files: body.files, includes: body.includes, hidden: body.hidden, published: true,
      ...(!body.id && { autoPrice: true, saleUsd: null }),
    });
    if (result !== "saved") {
      if (!body.id) await query("delete from products where id = $1", [id]);
      throw new Problem(409, "It was changed somewhere else a moment ago. Reload the page and try again.");
    }
    refreshCatalog();
    return Response.json({ id, slug: now.slug });
  });
