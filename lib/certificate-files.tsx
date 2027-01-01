/* Finds certificates, and draws them as a PDF or a picture. */
import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { headers } from "next/headers";
import { ImageResponse } from "next/og";
import { PDFDocument } from "pdf-lib";
import { CertificateArt, SHEET } from "@/components/certificate";
import { HOST, SITE } from "./site-url.ts";
import { addressOf, numberOf, PATH } from "./certificate-path.ts";
import { allow } from "./db.ts";
import { getCertificate, getCertificateAt, getCertificatesOf, type CertificateRow } from "./store.ts";

/** Six digits now. The longer IDs on older certificates are still accepted. */
const ID = /^(\d{6}|MTS-(20\d\d-)?[2-9A-Z]{4}-[2-9A-Z]{4})$/;
export async function findCertificate(value: string) {
  let id = value;
  try { id = decodeURIComponent(value); } catch { /* a stray % sign: check it as it is */ }
  id = id.replace(/[#\s]/g, "").toUpperCase();
  return ID.test(id) ? getCertificate(id) : undefined;
}
export const certificateAt = async (path: string) => (PATH.test(path) && path.length < 200 ? getCertificateAt(path) : undefined);
export const certificatesOf = async (person: string) => (PATH.test(`${person}/x`) && person.length < 80 ? getCertificatesOf(person) : []);

/** Numbers are short, so one visitor can only try so many. Nobody can walk through them all to collect names. */
export async function mayCheck(): Promise<boolean> {
  const head = await headers();
  return allow(`verify:${head.get("x-vercel-forwarded-for") ?? head.get("x-real-ip") ?? head.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local"}`, 100, 10);
}
export const tooMany = () => new Response("That's a lot of checks. Please wait a few minutes.", { status: 429, headers: { "Retry-After": "600" } });
export type Found = CertificateRow;

export const certificateFacts = (c: Pick<Found, "id" | "name" | "title" | "issued_at" | "path" | "own">) => ({
  id: numberOf(c.id), name: c.name, title: c.title, address: addressOf(c.path ?? `verify/${c.id}`, c.own, HOST), scan: `${new URL(SITE).host}/verify/${c.id}`,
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
  pdf.setSubject(`Certificate ${numberOf(certificate.id)}`);
  const page = pdf.addPage([841.89, 595.28]);
  page.drawImage(await pdf.embedPng(await certificatePng(certificate, 3)), { x: 0, y: 0, width: 841.89, height: 595.28 });
  return pdf.save();
}
