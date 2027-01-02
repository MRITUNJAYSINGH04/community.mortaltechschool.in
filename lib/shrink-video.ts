/* Makes a smaller copy of a video in the browser, for Instagram's 300 MB. Nothing is sent anywhere while it works. */

/** Instagram shows at most 1920 pixels and makes every video far lighter itself, so more than this is only weight. */
const LONGEST = 1920, AUDIO = 128_000;
/** How many bits a second fit into `bytes`, with a little left over. */
export const bitrateFor = (bytes: number, seconds: number) => Math.round(Math.min(12_000_000, Math.max(300_000, ((bytes * 8) / seconds) * 0.9 - AUDIO)));
/** Even numbers, because video can't have half a pixel pair. */
export function sizeFor(width: number, height: number) {
  const scale = Math.min(1, LONGEST / Math.max(width, height)), even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
  return { width: even(width), height: even(height) };
}

export async function shrinkVideo(file: File, bytes: number, onProgress: (percent: number) => void, signal: AbortSignal): Promise<{ ok: true; file: File } | { ok: false; message: string }> {
  const no = (message: string) => ({ ok: false as const, message });
  if (!("VideoEncoder" in window)) return no("This browser can't make videos smaller. Use Chrome or Edge on a computer.");
  // Loaded only when it is needed, because it is big.
  const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output } = await import("mediabunny");
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) return no("There is no video in this file.");
    const target = new BufferTarget(), seconds = await input.computeDuration(), size = sizeFor(track.displayWidth, track.displayHeight);
    const conversion = await Conversion.init({
      input, output: new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target }), tracks: "primary",
      video: { codec: "avc", bitrate: bitrateFor(bytes, seconds), ...size, fit: "fill", forceTranscode: true },
      audio: { codec: "aac" }, // kept as it is when it already is AAC
    });
    if (!conversion.isValid || conversion.discardedTracks.length) return no("This browser can't read this kind of video. Save it as an ordinary MP4 first.");
    conversion.onProgress = (part) => onProgress(Math.min(99, Math.floor(part * 100)));
    const stop = () => void conversion.cancel();
    signal.addEventListener("abort", stop);
    await conversion.execute().finally(() => signal.removeEventListener("abort", stop));
    if (!target.buffer || target.buffer.byteLength > bytes) return no("The smaller copy is still too big. Make the video shorter.");
    return { ok: true, file: new File([target.buffer], `${file.name.replace(/\.\w+$/, "")}-smaller.mp4`, { type: "video/mp4" }) };
  } catch (error) {
    if (signal.aborted) return no("Stopped.");
    console.error("The video couldn't be made smaller:", error);
    return no("The video couldn't be made smaller. Save it as an ordinary MP4 first.");
  } finally { input.dispose(); }
}
