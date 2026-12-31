import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { PDFDocument } from "pdf-lib";
import { CertificateArt, SHEET } from "@/components/certificate";
import { HOST } from "./site-url.ts";
import { PATH } from "./certificate-path.ts";
import { getCertificate, getCertificateAt, type CertificateRow } from "./store.ts";

/** The year was added to the ID later, so older certificates are still accepted. */
const ID = /^MTS-(20\d\d-)?[2-9A-Z]{4}-[2-9A-Z]{4}$/;
export async function findCertificate(value: string) {
  const id = decodeURIComponent(value).trim().toUpperCase();
  return ID.test(id) ? getCertificate(id) : undefined;
}
export const certificateAt = async (path: string) => (PATH.test(path) && path.length < 200 ? getCertificateAt(path) : undefined);
export type Found = CertificateRow;

export const certificateFacts = (c: Pick<Found, "id" | "name" | "title" | "issued_at" | "path">) => ({
  id: c.id, name: c.name, title: c.title, address: `${HOST}/${c.path ?? `verify/${c.id}`}`,
  date: new Date(c.issued_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }),
});

export const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));
const FONTS = [["Funnel", "FunnelDisplay-SemiBold.ttf", 600], ["Inter", "Inter-Regular.ttf", 400], ["Inter", "Inter-Bold.ttf", 700], ["JetBrains", "JetBrainsMono-Regular.ttf", 400], ["Signature", "MrsSaintDelafield-Regular.ttf", 400]] as const;

/** `scale` 3 is A4 at about 300 dots per inch, which is what printers want. */
export async function certificatePng(certificate: Found, scale: number): Promise<Buffer> {
  const fonts = await Promise.all(FONTS.map(async ([name, file, weight]) => ({ name, weight, style: "normal" as const, data: await font(file) })));
  const image = new ImageResponse(
    <CertificateArt {...certificateFacts(certificate)} u={(n) => `${n * scale}px`} fonts={{ display: "Funnel", text: "Inter", mono: "JetBrains", script: "Signature" }} />,
    { width: SHEET.width * scale, height: SHEET.height * scale, fonts },
  );
  return Buffer.from(await image.arrayBuffer());
}

export async function certificatePdf(certificate: Found): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${certificate.title}: ${certificate.name}`);
  pdf.setAuthor("Mortal Tech School");
  pdf.setSubject(`Certificate ${certificate.id}`);
  const page = pdf.addPage([841.89, 595.28]);
  page.drawImage(await pdf.embedPng(await certificatePng(certificate, 3)), { x: 0, y: 0, width: 841.89, height: 595.28 });
  return pdf.save();
}
