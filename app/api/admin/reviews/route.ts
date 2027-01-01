import { revalidateTag } from "next/cache";
import { z } from "zod";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { REVIEWS_TAG, setReview } from "@/lib/reviews";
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
