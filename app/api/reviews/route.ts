/* Saves a student's review, which waits for approval. */
import { z } from "zod";
import { allow } from "@/lib/db";
import { answer, Problem, read, requireViewer, uuid } from "@/lib/http";
import { saveReview } from "@/lib/reviews";

const Body = z.object({ productId: uuid, name: z.string().trim().min(2, "Enter the name to show.").max(60), stars: z.number("Choose 1 to 5 stars.").int().min(1, "Choose 1 to 5 stars.").max(5), body: z.string().trim().max(1500, "Keep it under 1,500 characters.") });

/** Only someone who has the product can review it, and the admin approves each one before it shows. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const viewer = await requireViewer(), { productId, ...review } = await read(request, Body);
    if (!(await allow(`review:${viewer.email}`, 10, 60))) throw new Problem(429, "Too many changes. Try again in an hour.");
    if (!(await saveReview(viewer, productId, review))) throw new Problem(403, "Only people who have this can review it.");
    return Response.json({ ok: true });
  });
