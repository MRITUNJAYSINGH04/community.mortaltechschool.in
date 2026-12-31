import { z } from "zod";
import { PASS_PERCENT } from "@/lib/catalog";
import { record } from "@/lib/events";
import { answer, Problem, read, requireViewer, uuid } from "@/lib/http";
import { cityOf } from "@/lib/region";
import { getCertificate, issueCertificate, renameCertificate } from "@/lib/store";

const name = z.string().trim().min(2, "Enter your name as it should appear.").max(80, "That name is too long for the certificate.");
const Body = z.object({ productId: uuid, name });

export const POST = (request: Request) =>
  answer(request, async () => {
    const viewer = await requireViewer();
    const { productId, name } = await read(request, Body);
    const issued = await issueCertificate(viewer, productId, name);
    if (!issued) throw new Problem(409, `Finish at least ${PASS_PERCENT}% of the course first, then claim your certificate.`);
    const certificate = (await getCertificate(issued.id))!;
    if (issued.isNew) await record("CERTIFICATE_ISSUED", { email: viewer.email, id: issued.id, title: certificate.title, meta: { city: cityOf(request) } });
    return Response.json({ id: certificate.id, path: certificate.path ?? `verify/${certificate.id}`, at: certificate.issued_at });
  });

/** Corrects a misspelt name, once. */
export const PATCH = (request: Request) =>
  answer(request, async () => {
    const viewer = await requireViewer();
    const body = await read(request, z.object({ id: z.string().max(40), name }));
    const path = await renameCertificate(viewer, body.id, body.name);
    if (!path) throw new Problem(409, "The name on this certificate has already been corrected once. Email us if it's still wrong.");
    return Response.json({ path });
  });
