/* Approves, hides, adds or deletes reviews. */
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { addReview, deleteReview, REVIEWS_TAG, setReview } from "@/lib/reviews";
import { log } from "@/lib/store";

export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("people");
    const { id, status } = await read(request, z.object({ id: uuid, status: z.enum(["shown", "hidden"]) }));
    const [row] = await setReview(id, status);
    if (!row) throw new Problem(404, "That review was not found.");
    revalidateTag(REVIEWS_TAG, { expire: 0 });
    await log(`${status === "shown" ? "Approved" : "Hid"} a review by ${row.name}`, id);
    return Response.json({ ok: true });
  });

const Added = z.object({
  productId: uuid, name: z.string().trim().min(2, "Enter the student's name.").max(60), stars: z.number().int().min(1).max(5), body: z.string().trim().min(3, "Enter what they wrote.").max(1500),
  source: z.union([z.literal(""), z.url({ protocol: /^https$/, error: "The link must start with https://" }).max(500)]), real: z.literal(true, "Only add words a real student gave you."),
});

/** Adds a review a student gave somewhere else. */
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("people");
    const { productId, real, ...review } = await read(request, Added);
    if (real) await addReview(productId, review);
    revalidateTag(REVIEWS_TAG, { expire: 0 });
    await log(`Added a review by ${review.name}`, productId);
    return Response.json({ ok: true });
  });

export const DELETE = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("people");
    const [row] = await deleteReview((await read(request, z.object({ id: uuid }))).id);
    if (!row) throw new Problem(404, "That review was not found.");
    revalidateTag(REVIEWS_TAG, { expire: 0 });
    await log(`Deleted a review by ${row.name}`, "reviews");
    return Response.json({ ok: true });
  });
