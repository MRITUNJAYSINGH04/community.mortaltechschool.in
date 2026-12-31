import { z } from "zod";
import { answer, Problem, read, requireViewer, uuid } from "@/lib/http";
import { issueCertificate } from "@/lib/store";

const Body = z.object({ productId: uuid, name: z.string().trim().min(2, "Enter your name as it should appear.").max(80, "That name is too long for the certificate.") });

export const POST = (request: Request) =>
  answer(request, async () => {
    const viewer = await requireViewer();
    const { productId, name } = await read(request, Body);
    const id = await issueCertificate(viewer, productId, name);
    if (!id) throw new Problem(409, "Finish every lesson first, including any still being added, then claim your certificate.");
    return Response.json({ id });
  });
