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
export async function addFromDrive(link: string): Promise<{ ok: true; file: Uploaded } | { ok: false; message: string }> {
  const reply = await send<{ file: Uploaded; look: string }>("/api/admin/social/drive", { link });
  if (!reply.ok) return reply;
  const { file, look } = reply.data, seen = file.type.startsWith("video/") ? await measureVideo(look) : {};
  if (seen.seconds || seen.width) await send("/api/admin/social/drive", { id: file.id, ...seen }, "PATCH");
  return { ok: true, file: { ...file, width: seen.width ?? null, height: seen.height ?? null, seconds: seen.seconds ?? null } };
}

/** Sends a file to the site's storage and reports how far it has got, from 0 to 100. */
export async function uploadFile(file: File, purpose: "file" | "social", onProgress: (percent: number) => void = () => {}): Promise<{ ok: true; file: Uploaded } | { ok: false; message: string }> {
  const started = await send<{ id: string; url: string; pieces?: boolean }>("/api/admin/uploads", { name: file.name, type: file.type || "application/octet-stream", size: file.size, purpose, ...(await measure(file)) });
  if (!started.ok) return started;
  if (started.data.pieces) {
    const sent = await uploadToYoutube(started.data.url, file, onProgress, new AbortController().signal, "Google Drive");
    if (!sent.ok) return sent;
  } else if (!(await put(started.data.url, file, onProgress))) return { ok: false, message: "The upload was cut off. Check your connection and try again." };
  const ended = await send<Uploaded>("/api/admin/uploads", { id: started.data.id }, "PATCH");
  return ended.ok ? { ok: true, file: ended.data } : ended;
}
const put = (address: string, file: File, onProgress: (percent: number) => void) =>
  new Promise<boolean>((done) => {
    const request = new XMLHttpRequest();
    request.open("PUT", address);
    request.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    request.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    request.onload = () => done(request.status >= 200 && request.status < 300);
    request.onerror = () => done(false);
    request.send(file);
  });
