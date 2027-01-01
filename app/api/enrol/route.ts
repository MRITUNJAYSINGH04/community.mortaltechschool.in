import { z } from "zod";
import { allow } from "@/lib/db";
import { record } from "@/lib/events";
import { answer, Problem, read, requireViewer } from "@/lib/http";
import { cityOf, getRegion } from "@/lib/region";
import { accountOf, hasAccount } from "@/lib/session";
import { enrolFree } from "@/lib/store";

/** Opens a free product in one click, for someone with an account. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const viewer = await requireViewer();
    if (!hasAccount(viewer)) throw new Problem(401, "Sign in first, so this stays in your account.");
    const { product: slug } = await read(request, z.object({ product: z.string().max(80) }));
    if (!(await allow(`enrol:${viewer.email}`, 30, 60))) throw new Problem(429, "Too many attempts. Try again in an hour.");
    const result = await enrolFree(viewer.email, slug, (await getRegion()).country, accountOf(viewer));
    if (!result) throw new Problem(409, "This one isn't free any more. Reload the page to see its price.");
    if (result === "theirs") throw new Problem(409, "This is already open under your email, from before you made this account. Sign in the way you did then, or write to us.");
    if (result === "removed") throw new Problem(403, "Your access to this was removed. Write to us if you think that's a mistake.");
    if (result.isNew) await record("FREE_ENROLL", { email: viewer.email, id: result.id, title: result.title, meta: { city: cityOf(request) } });
    return Response.json({ url: result.kind === "bundle" ? "/dashboard" : `/learn/${slug}` });
  });
