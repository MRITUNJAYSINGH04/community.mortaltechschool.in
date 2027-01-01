import { z } from "zod";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { issueByAdmin } from "@/lib/store";

const Body = z.object({ id: uuid, name: z.string().trim().min(2, "Enter the student's full name.").max(80, "That name is too long for the certificate.").regex(/\p{L}.*\p{L}/u, "Enter the student's full name.") });

/** Gives a student their certificate without waiting for the pass mark. The admin is the one vouching for them. */
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("people");
    const { id, name } = await read(request, Body);
    const issued = await issueByAdmin(id, name);
    if (!issued) throw new Problem(409, "This student needs open access to a course first.");
    return Response.json({ id: issued.id, isNew: issued.isNew });
  });
