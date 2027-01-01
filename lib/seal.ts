/* Encrypts and opens secrets kept in the database or the Sheet. */
import "server-only";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { appSecret } from "./app-secret.ts";

/** A key made from the site's secret and used only for this. Changing that secret means pressing "Send everything again" in the admin panel. */
const key = () => Buffer.from(hkdfSync("sha256", appSecret(), "mortal-tech-school", "sheet-links", 32));

/** Hides a video source or file link before it goes into the Google Sheet, so someone who can read the Sheet can't open what it points to. */
export function seal(text: string): string {
  if (!text) return "";
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return `v1.${Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url")}`;
}

/** Returns an empty string for anything this site did not seal itself. */
export function unseal(sealed: unknown): string {
  if (typeof sealed !== "string" || !sealed.startsWith("v1.")) return "";
  try {
    const data = Buffer.from(sealed.slice(3), "base64url");
    const decipher = createDecipheriv("aes-256-gcm", key(), data.subarray(0, 12), { authTagLength: 16 });
    decipher.setAuthTag(data.subarray(12, 28));
    return decipher.update(data.subarray(28)).toString("utf8") + decipher.final("utf8");
  } catch {
    return "";
  }
}
