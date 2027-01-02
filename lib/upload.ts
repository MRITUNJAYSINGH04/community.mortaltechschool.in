/* Uploads a file from the browser. */
import { send } from "./send.ts";
import { uploadToYoutube } from "./youtube-upload.ts";

export type Uploaded = { id: string; name: string; type: string; size: number; width: number | null; height: number | null; seconds: number | null };
export const fileSize = (bytes: number) => (bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_048_576).toFixed(1)} MB`);

/** The size of a picture or the length of a video, read in the browser. Empty for anything else. */
export type Measured = { width?: number; height?: number; seconds?: number };
export async function measure(file: File): Promise<Measured> {
  if (file.type.startsWith("image/")) return createImageBitmap(file).then((p) => ({ width: p.width, height: p.height }), () => ({}));
  if (!file.type.startsWith("video/")) return {};
  const address = URL.createObjectURL(file);
  return measureVideo(address).finally(() => URL.revokeObjectURL(address));
}
/** The same for a video that is already somewhere on the web. Gives up after 20 seconds, and then the post simply isn't checked for length. */
export const measureVideo = (address: string): Promise<Measured> =>
  new Promise((done) => {
    const video = document.createElement("video"), timer = setTimeout(() => end({}), 20_000);
    const end = (found: Measured) => { clearTimeout(timer); video.onloadedmetadata = video.onerror = null; video.removeAttribute("src"); done(found); };
    video.preload = "metadata";
    video.onloadedmetadata = () => end({ width: video.videoWidth || undefined, height: video.videoHeight || undefined, seconds: Number.isFinite(video.duration) ? Math.max(1, Math.round(video.duration)) : undefined });
    video.onerror = () => end({});
    video.src = address;
  });

/** Adds a file that is already on Google Drive, from its link. */
export async function addFromDrive(link: string): Promise<{ ok: true; file: Uploaded; look: string } | { ok: false; message: string }> {
  const reply = await send<{ file: Uploaded; look: string }>("/api/admin/social/drive", { link });
  if (!reply.ok) return reply;
  const { file, look } = reply.data, seen = file.type.startsWith("video/") ? await measureVideo(look) : {};
  if (seen.seconds || seen.width) await send("/api/admin/social/drive", { id: file.id, ...seen }, "PATCH");
  return { ok: true, look, file: { ...file, width: seen.width ?? null, height: seen.height ?? null, seconds: seen.seconds ?? null } };
}

type Sent = { ok: true; file: Uploaded } | { ok: false; message: string };
type Place = { id: string; url: string; pieces?: boolean; parts?: string[]; part?: number };
const STOPPED = { ok: false as const, message: "The upload was stopped." };
/** Sends a file to the site's storage and reports how far it has got, from 0 to 100. */
export async function uploadFile(file: File, purpose: "file" | "social", onProgress: (percent: number) => void = () => {}, signal = new AbortController().signal): Promise<Sent> {
  const started = await send<Place>("/api/admin/uploads", { name: file.name, type: file.type || "application/octet-stream", size: file.size, purpose, ...(await measure(file)) });
  if (!started.ok) return started;
  const { id, url, pieces, parts, part } = started.data;
  const sent = parts ? await sendParts(parts, part!, file, onProgress, signal)
    : pieces ? await uploadToYoutube(url, file, onProgress, signal, "Google Drive")
    : (await put(url, file, file.type, (n) => onProgress(Math.round((n / file.size) * 100)), signal)) ? { ok: true as const } : { ok: false as const, message: "The upload was cut off. Check your connection and try again." };
  let ended = sent.ok && !signal.aborted ? await send<Uploaded>("/api/admin/uploads", { id }, "PATCH") : null;
  // Everything arrived, so one lost answer shouldn't throw it all away.
  for (let n = 1; ended && !ended.ok && (ended.status === 0 || ended.status >= 500) && n < 4 && !signal.aborted; n++) {
    await new Promise((done) => setTimeout(done, 1500 * n));
    ended = await send<Uploaded>("/api/admin/uploads", { id }, "PATCH");
  }
  if (ended?.ok) return { ok: true, file: ended.data };
  if (purpose === "social") void forgetFile(id); // so half a video doesn't take up room
  return signal.aborted ? STOPPED : ended ?? (sent as { ok: false; message: string });
}
export const forgetFile = (id: string) => send("/api/admin/uploads", { id }, "DELETE");

/** A big video goes up in parts. A part that fails is sent again, and what already arrived stays. */
export async function sendParts(addresses: string[], size: number, file: File, onProgress: (percent: number) => void, signal: AbortSignal, wait = 1000): Promise<{ ok: true } | { ok: false; message: string }> {
  const show = (bytes: number) => onProgress(Math.min(100, Math.floor((bytes / file.size) * 100)));
  for (let n = 0, failures = 0; n < addresses.length; ) {
    if (signal.aborted) return STOPPED;
    if (await put(addresses[n]!, file.slice(n * size, (n + 1) * size), "application/octet-stream", (sent) => show(n * size + sent), signal)) { n++; failures = 0; show(n * size); continue; }
    if (++failures > 7) return { ok: false, message: "The connection was lost for too long. Press Try again." };
    if (!signal.aborted) await new Promise((done) => setTimeout(done, Math.min(20_000, wait * 2 ** (failures - 1))));
  }
  return { ok: true };
}
const put = (address: string, body: Blob, type: string, onBytes: (n: number) => void, signal: AbortSignal) =>
  new Promise<boolean>((done) => {
    const request = new XMLHttpRequest(), stop = () => request.abort();
    request.open("PUT", address);
    request.setRequestHeader("Content-Type", type || "application/octet-stream");
    request.upload.onprogress = (e) => onBytes(e.loaded);
    request.onloadend = () => { signal.removeEventListener("abort", stop); done(request.status >= 200 && request.status < 300); };
    signal.addEventListener("abort", stop);
    request.send(body);
  });
