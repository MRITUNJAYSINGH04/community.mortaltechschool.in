/* Uploaded files: in Supabase's private storage, in the owner's Google Drive when they are big, or in a folder on your own computer. */
import "server-only";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeStream } from "node:stream/web";
import { query } from "./db.ts";
import { openDriveFile } from "./drive.ts";
import { deleteDrive, driveReady, driveSize, readDrive, startDrive } from "./google.ts";
import { Problem } from "./problem.ts";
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
/** Videos for social posts may be bigger than that. Those are kept in the owner's Google Drive until they have been posted. */
export const MAX_VIDEO = 500 * 1024 * 1024;

/** `path` is a place in Supabase, or "drive:<id>" for our own file in the owner's Drive, or "link:<id>" for a Drive link the admin pasted. */
export const inDrive = (media: { path: string }) => media.path.match(/^(drive|link):([\w-]+)$/)?.slice(1) as ["drive" | "link", string] | undefined;

export type Media = { id: string; path: string; name: string; type: string; size: number; width: number | null; height: number | null; seconds: number | null; purpose: "file" | "social"; gone: boolean };
const FIELDS = "id, path, name, type, size::float8 as size, width, height, seconds, purpose, gone";
export const getMedia = async (id: string) => (await query<Media>(`select ${FIELDS} from media where id = $1 and ready and not gone`, [id]))[0] ?? null;

async function call(route: string, body?: unknown, method = "POST"): Promise<Response> {
  return fetch(`${url()}/storage/v1/${route}`, { method, headers: { apikey: key(), Authorization: `Bearer ${key()}`, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(15_000) });
}

/** Where the browser should send a new file, with PUT. `pieces` means Google Drive, which takes it in pieces. */
export async function startUpload(file: { name: string; type: string; size: number; width?: number | null; height?: number | null; seconds?: number | null; purpose: "file" | "social" }, origin: string): Promise<{ id: string; url: string; pieces?: boolean }> {
  const ending = file.name.match(/\.[a-z0-9]{1,8}$/i)?.[0].toLowerCase() ?? "", id = crypto.randomUUID(), where = `${file.purpose}/${id}${ending}`;
  const keep = (place: string) => query("insert into media (id, path, name, type, size, width, height, seconds, purpose) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)", [id, place, file.name, file.type, file.size, file.width ?? null, file.height ?? null, file.seconds ?? null, file.purpose]);
  if (file.size > MAX_FILE) {
    if (await driveReady()) {
      const made = await startDrive(file, origin);
      await keep(`drive:${made.id}`);
      return { id, url: made.url, pieces: true };
    }
    if (cloudStorage()) throw new Problem(409, "Files over 50 MB are kept in your Google Drive. Connect Google Sheets under Settings first, or paste a Google Drive link.");
  }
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
  await keep(where);
  return { id, url: target };
}

/** Uses a file that is already on Google Drive. Nothing is copied: it is read from there when the post goes out. */
export async function addDriveLink(driveId: string): Promise<Media> {
  const found = await openDriveFile(driveId, "bytes=0-0").catch(() => null);
  void found?.body.cancel().catch(() => {});
  if (!found) throw new Problem(422, "This file can't be opened yet. In Google Drive press Share, set General access to Anyone with the link, and add it again.");
  const size = Number(found.range?.match(/\/(\d+)$/)?.[1] ?? found.size ?? 0), name = (found.name ?? "Google Drive file").slice(0, 200), ending = name.match(/\.(\w+)$/)?.[1]?.toLowerCase() ?? "";
  const type = /^(video|image)\//.test(found.type) ? found.type.split(";")[0]! : ({ mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png" } as Record<string, string>)[ending];
  if (!type) throw new Problem(422, "This isn't a video or a picture. Use an MP4 or MOV file.");
  if (!size) throw new Problem(422, "Google Drive didn't say how big this file is. Try again in a minute.");
  if (size > MAX_VIDEO) throw new Problem(422, "Videos can be up to 500 MB. For a longer one, use the YouTube page, which takes any size.");
  const id = crypto.randomUUID();
  await query("insert into media (id, path, name, type, size, purpose, ready) values ($1,$2,$3,$4,$5,'social',true)", [id, `link:${driveId}`, name, type, size]);
  return (await getMedia(id))!;
}
/** What only the browser can see: how big the picture is and how long the video runs. */
export const describeMedia = (id: string, m: { width?: number | null; height?: number | null; seconds?: number | null }) => query("update media set width = $2, height = $3, seconds = $4 where id = $1 and path like 'link:%'", [id, m.width ?? null, m.height ?? null, m.seconds ?? null]);

type Opened = { body: ReadableStream<Uint8Array>; size: string | null; range: string | null };
/** Opens a file, or a part of it, wherever it is kept. Null when it can't be read. */
export async function openMedia(media: Media, range?: string): Promise<Opened | null> {
  const [kind, id] = inDrive(media) ?? [];
  if (kind === "link") return openDriveFile(id!, range);
  if (!kind && !cloudStorage()) {
    const [, a, b] = range?.match(/^bytes=(\d+)-(\d*)$/) ?? [], start = Number(a ?? 0), end = Math.min(b ? Number(b) : Infinity, media.size - 1);
    return { body: Readable.toWeb(createReadStream(localPath(media), a ? { start, end } : {})) as never, size: String(end - start + 1), range: a ? `bytes ${start}-${end}/${media.size}` : null };
  }
  const reply = kind === "drive" ? await readDrive(id!, range) : await fetch(await linkTo(media, 6 * 3600), { headers: range ? { Range: range } : {}, cache: "no-store" });
  return reply.ok && reply.body ? { body: reply.body, size: reply.headers.get("content-length"), range: reply.headers.get("content-range") } : null;
}

/** Only for your own computer. */
export async function saveLocal(id: string, body: NodeStream): Promise<boolean> {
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
  const [kind, driveId] = inDrive(row) ?? [];
  if (kind) {
    if (kind === "drive" && (await driveSize(driveId!)) !== row.size) return null;
  } else if (cloudStorage()) {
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
  if (!cloudStorage() || inDrive(media)) {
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
  const [kind, id] = inDrive(media) ?? [];
  // A file the admin linked to is theirs, so it stays. Our own copy in their Drive goes.
  if (kind) { if (kind === "drive") await deleteDrive(id!); }
  else if (cloudStorage()) await call(`object/${BUCKET}`, { prefixes: [media.path] }, "DELETE");
  else await rm(localPath(media), { force: true });
  await query("update media set gone = true where id = $1", [media.id]);
}

export const storageUsed = async () => (await query<{ bytes: number; files: number }>("select coalesce(sum(size), 0)::float8 as bytes, count(*)::int as files from media where ready and not gone and path not like 'drive:%' and path not like 'link:%'"))[0]!;
