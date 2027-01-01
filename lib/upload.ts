/* Uploads a file from the browser. */
import { send } from "./send.ts";

export type Uploaded = { id: string; name: string; type: string; size: number; width: number | null; height: number | null; seconds: number | null };
export const fileSize = (bytes: number) => (bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_048_576).toFixed(1)} MB`);

/** The size of a picture or the length of a video, read in the browser. Empty for anything else. */
export async function measure(file: File): Promise<{ width?: number; height?: number; seconds?: number }> {
  if (file.type.startsWith("image/")) return createImageBitmap(file).then((p) => ({ width: p.width, height: p.height }), () => ({}));
  if (!file.type.startsWith("video/")) return {};
  return new Promise((done) => {
    const video = document.createElement("video"), address = URL.createObjectURL(file);
    const end = (found: { width?: number; height?: number; seconds?: number }) => { URL.revokeObjectURL(address); done(found); };
    video.preload = "metadata";
    video.onloadedmetadata = () => end({ width: video.videoWidth || undefined, height: video.videoHeight || undefined, seconds: Number.isFinite(video.duration) ? Math.max(1, Math.round(video.duration)) : undefined });
    video.onerror = () => end({});
    video.src = address;
  });
}

/** Sends a file to the site's storage and reports how far it has got, from 0 to 100. */
export async function uploadFile(file: File, purpose: "file" | "social", onProgress: (percent: number) => void = () => {}): Promise<{ ok: true; file: Uploaded } | { ok: false; message: string }> {
  const started = await send<{ id: string; url: string }>("/api/admin/uploads", { name: file.name, type: file.type || "application/octet-stream", size: file.size, purpose, ...(await measure(file)) });
  if (!started.ok) return started;
  const sent = await new Promise<boolean>((done) => {
    const request = new XMLHttpRequest();
    request.open("PUT", started.data.url);
    request.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    request.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    request.onload = () => done(request.status >= 200 && request.status < 300);
    request.onerror = () => done(false);
    request.send(file);
  });
  if (!sent) return { ok: false, message: "The upload was cut off. Check your connection and try again." };
  const ended = await send<Uploaded>("/api/admin/uploads", { id: started.data.id }, "PATCH");
  return ended.ok ? { ok: true, file: ended.data } : ended;
}
