/* Gives a student the certificate they have earned. */
import { z } from "zod";
import { record } from "@/lib/events";
import { answer, Problem, read, requireViewer, uuid } from "@/lib/http";
import { cityOf } from "@/lib/region";
import { certificateOpens, getCertificate, issueCertificate } from "@/lib/store";

const Body = z.object({ productId: uuid, name: z.string().trim().min(2, "Enter your name as it should appear.").max(80, "That name is too long for the certificate.").regex(/\p{L}.*\p{L}/u, "Enter your name as it should appear.") });

/** Makes the certificate someone has earned. The name is taken once: asking again returns the same certificate, and later ones carry the same name. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const viewer = await requireViewer();
    const { productId, name } = await read(request, Body);
    const issued = await issueCertificate(viewer, productId, name);
    const opens = issued ? null : await certificateOpens(viewer, productId);
    if (opens) throw new Problem(409, `You've marked these lessons as done faster than they can be watched. Your certificate opens on ${new Date(opens).toLocaleString("en-GB", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" })}, India time. Come back then and enter your name.`);
    if (!issued) throw new Problem(409, "Finish more of the course first, then claim your certificate. Its page shows how much is left.");
    const certificate = (await getCertificate(issued.id))!;
    if (issued.isNew) await record("CERTIFICATE_ISSUED", { email: viewer.email, id: issued.id, title: certificate.title, meta: { city: cityOf(request) } });
    return Response.json({ id: certificate.id, path: certificate.path ?? `verify/${certificate.id}`, at: certificate.issued_at, own: certificate.own });
  });
