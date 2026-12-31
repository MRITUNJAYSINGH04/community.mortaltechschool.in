import { z } from "zod";
import { PASS_PERCENT } from "@/lib/catalog";
import { record } from "@/lib/events";
import { answer, Problem, read, requireViewer, uuid } from "@/lib/http";
import { cityOf } from "@/lib/region";
import { getCertificate, issueCertificate } from "@/lib/store";

const Body = z.object({ productId: uuid, name: z.string().trim().min(2, "Enter your name as it should appear.").max(80, "That name is too long for the certificate.") });

export const POST = (request: Request) =>
  answer(request, async () => {
    const viewer = await requireViewer();
    const { productId, name } = await read(request, Body);
    const issued = await issueCertificate(viewer, productId, name);
    if (!issued) throw new Problem(409, `Finish at least ${PASS_PERCENT}% of the course first, then claim your certificate.`);
    if (issued.isNew) await record("CERTIFICATE_ISSUED", { email: viewer.email, id: issued.id, title: (await getCertificate(issued.id))!.title, meta: { city: cityOf(request) } });
    return Response.json({ id: issued.id });
  });
