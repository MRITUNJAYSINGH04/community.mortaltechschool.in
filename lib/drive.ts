/* Reads a file from Google Drive without showing its link. */
import "server-only";
import { importPKCS8, SignJWT } from "jose";

type Download = { body: ReadableStream<Uint8Array>; type: string; name: string | null; size: string | null; range: string | null };
type Account = { client_email: string; private_key: string };

let token: { value: string; expires: number } | null = null;

async function getToken(account: Account): Promise<string> {
  if (token && token.expires > Date.now()) return token.value;
  const key = await importPKCS8(account.private_key.replace(/\\n/g, "\n"), "RS256");
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/drive.readonly" })
    .setProtectedHeader({ alg: "RS256" }).setIssuer(account.client_email).setAudience("https://oauth2.googleapis.com/token").setIssuedAt().setExpirationTime("1h").sign(key);
  const reply = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!reply.ok) throw new Error(`Google refused the service account: ${reply.status}`);
  token = { value: ((await reply.json()) as { access_token: string }).access_token, expires: Date.now() + 50 * 60_000 };
  return token.value;
}

/**
 * Opens a Drive file on the server, so its link never reaches the browser.
 * With GOOGLE_SERVICE_ACCOUNT the file can stay private. Without it, the file must be shared as "Anyone with the link".
 */
export async function openDriveFile(id: string, range?: string): Promise<Download | null> {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT;
  if (!raw) return open(`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`, range ? { Range: range } : {});

  const headers = { Authorization: `Bearer ${await getToken(JSON.parse(raw) as Account)}` };
  const api = `https://www.googleapis.com/drive/v3/files/${id}`;
  const about = await fetch(`${api}?fields=name,mimeType&supportsAllDrives=true`, { headers, cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!about.ok) return null;
  const file = (await about.json()) as { name: string; mimeType: string };
  const isGoogleDoc = file.mimeType.startsWith("application/vnd.google-apps.");
  const found = await open(isGoogleDoc ? `${api}/export?mimeType=application/pdf` : `${api}?alt=media&supportsAllDrives=true`, range ? { ...headers, Range: range } : headers);
  return found && { ...found, name: isGoogleDoc ? `${file.name}.pdf` : file.name };
}

async function open(url: string, headers: Record<string, string> = {}): Promise<Download | null> {
  // With a time limit Next hands the file through. Without one it keeps a second copy in memory.
  const reply = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(280_000) });
  const type = reply.headers.get("content-type") ?? "application/octet-stream";
  // A web page here means Drive is asking someone to sign in or saying the file is gone.
  if (!reply.ok || !reply.body || (type.startsWith("text/html") && !reply.headers.get("content-disposition"))) {
    void reply.body?.cancel().catch(() => {}); // not awaited: Next keeps a copy of the reply, so this can wait forever
    return null;
  }
  const disposition = reply.headers.get("content-disposition") ?? "";
  const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  let name = disposition.match(/filename="([^"]+)"/)?.[1] ?? null;
  try { if (encoded) name = decodeURIComponent(encoded); } catch { /* keep the plain name */ }
  return { body: reply.body, type, name, size: reply.headers.get("content-encoding") ? null : reply.headers.get("content-length"), range: reply.headers.get("content-range") };
}
