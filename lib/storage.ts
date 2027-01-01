/* Uploaded files, in Supabase's private storage, or a folder on your own computer. */
import "server-only";
import { createWriteStream } from "node:fs";
import { mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";
import { query } from "./db.ts";
import { keyedHash, same } from "./session.ts";
import { SITE } from "./site-url.ts";

/**
 * Files uploaded in the admin panel. On the live site they go straight from the browser to a private Supabase bucket, because Vercel refuses big uploads.
 * On your own computer they are kept in a folder.
 */
const url = () => (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
const key = () => process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "";
export const cloudStorage = () => Boolean(url() && key());
export const storageReady = () => cloudStorage() || !process.env.VERCEL;
const BUCKET = "site-files";
const folder = () => path.resolve(/*turbopackIgnore: true*/ process.env.LOCAL_FILES ?? ".data-files");

/** Supabase's free plan takes files up to 50 MB and 1 GB in all. */
export const MAX_FILE = 50 * 1024 * 1024;

export type Media = { id: string; path: string; name: string; type: string; size: number; width: number | null; height: number | null; seconds: number | null; purpose: "file" | "social"; gone: boolean };
const FIELDS = "id, path, name, type, size::float8 as size, width, height, seconds, purpose, gone";
export const getMedia = async (id: string) => (await query<Media>(`select ${FIELDS} from media where id = $1 and ready and not gone`, [id]))[0] ?? null;

async function call(route: string, body?: unknown, method = "POST"): Promise<Response> {
  return fetch(`${url()}/storage/v1/${route}`, { method, headers: { apikey: key(), Authorization: `Bearer ${key()}`, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(15_000) });
}

/** Where the browser should send a new file, with PUT. */
export async function startUpload(file: { name: string; type: string; size: number; width?: number | null; height?: number | null; seconds?: number | null; purpose: "file" | "social" }): Promise<{ id: string; url: string }> {
  const ending = file.name.match(/\.[a-z0-9]{1,8}$/i)?.[0].toLowerCase() ?? "", id = crypto.randomUUID(), where = `${file.purpose}/${id}${ending}`;
  let target = `/api/admin/uploads/${id}`;
  if (cloudStorage()) {
    const sign = () => call(`object/upload/sign/${BUCKET}/${where}`, {});
    let reply = await sign();
    if (!reply.ok) {
      await call("bucket", { id: BUCKET, name: BUCKET, public: false }); // the first upload makes the private bucket
      reply = await sign();
    }
    const made = (await reply.json().catch(() => ({}))) as { url?: string; message?: string };
    if (!reply.ok || !made.url) throw new Error(`Supabase Storage refused an upload: ${made.message ?? reply.status}`);
    target = `${url()}/storage/v1${made.url}`;
  }
  await query("insert into media (id, path, name, type, size, width, height, seconds, purpose) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)", [id, where, file.name, file.type, file.size, file.width ?? null, file.height ?? null, file.seconds ?? null, file.purpose]);
  return { id, url: target };
}

/** Only for your own computer. */
export async function saveLocal(id: string, body: ReadableStream): Promise<boolean> {
  const [row] = await query<{ path: string }>("select path from media where id = $1 and not ready", [id]);
  if (cloudStorage() || !row) return false;
  const file = path.join(/*turbopackIgnore: true*/ folder(), row.path);
  await mkdir(path.dirname(file), { recursive: true });
  await pipeline(Readable.fromWeb(body), createWriteStream(file));
  return true;
}
export const localPath = (media: Media) => path.join(/*turbopackIgnore: true*/ folder(), media.path);

/** Checks the file really arrived before anything uses it. */
export async function finishUpload(id: string): Promise<Media | null> {
  const [row] = await query<Media>(`select ${FIELDS} from media where id = $1`, [id]);
  if (!row) return null;
  if (cloudStorage()) {
    const link = await linkTo(row, 60);
    const seen = await fetch(link, { headers: { Range: "bytes=0-0" }, signal: AbortSignal.timeout(15_000) });
    await seen.body?.cancel();
    if (!seen.ok) return null;
  } else if (!(await stat(/*turbopackIgnore: true*/ localPath(row)).catch(() => null))) return null;
  await query("update media set ready = true where id = $1", [id]);
  return row;
}

const stamp = (id: string, until: number, as: string) => keyedHash(`media:${id}:${until}:${as}`);
export const isLink = (id: string, until: number, as: string, sign: string) => until > Date.now() / 1000 && same(sign, stamp(id, until, as));

/** An address that works for a while, for a buyer's download or for Instagram to fetch a video. With `as`, it downloads under that name. */
export async function linkTo(media: Media, seconds: number, as = ""): Promise<string> {
  if (!cloudStorage()) {
    const until = Math.floor(Date.now() / 1000) + seconds;
    return `${process.env.VERCEL ? SITE : ""}/api/media/${media.id}?until=${until}&as=${encodeURIComponent(as)}&sign=${stamp(media.id, until, as)}`;
  }
  const reply = await call(`object/sign/${BUCKET}/${media.path}`, { expiresIn: seconds });
  const made = (await reply.json().catch(() => ({}))) as { signedURL?: string; message?: string };
  if (!reply.ok || !made.signedURL) throw new Error(`Supabase Storage has no such file: ${made.message ?? reply.status}`);
  return `${url()}/storage/v1${made.signedURL}${as ? `&download=${encodeURIComponent(as)}` : ""}`;
}

/** Frees the space. The row stays, so a post can still say what it contained. */
export async function removeMedia(media: Media) {
  if (cloudStorage()) await call(`object/${BUCKET}`, { prefixes: [media.path] }, "DELETE");
  else await rm(localPath(media), { force: true });
  await query("update media set gone = true where id = $1", [media.id]);
}

export const storageUsed = async () => (await query<{ bytes: number; files: number }>("select coalesce(sum(size), 0)::float8 as bytes, count(*)::int as files from media where ready and not gone"))[0]!;
