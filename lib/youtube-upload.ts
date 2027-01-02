/** Sends a file from the browser straight to YouTube or Google Drive in pieces. If the connection drops, it asks how much arrived and goes on from there. */
const PIECE = 32 * 1024 * 1024; // Google wants a multiple of 256 KB
const read = (text: string) => { try { return JSON.parse(text) as { id?: string; error?: { message?: string } }; } catch { return {}; } };
type Answer = { status: number; range: string | null; body: string };

const put = (address: string, body: Blob | null, range: string, onBytes: (n: number) => void, signal: AbortSignal) => new Promise<Answer | null>((done) => {
  const request = new XMLHttpRequest(), stop = () => request.abort();
  request.open("PUT", address);
  request.setRequestHeader("Content-Range", range);
  request.upload.onprogress = (e) => onBytes(e.loaded);
  request.onloadend = () => { signal.removeEventListener("abort", stop); done(request.status ? { status: request.status, range: request.getResponseHeader("Range"), body: request.responseText } : null); };
  signal.addEventListener("abort", stop);
  request.send(body);
});

export async function uploadToYoutube(address: string, file: File, onProgress: (percent: number) => void, signal: AbortSignal, where = "YouTube"): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  let from = 0, failures = 0, asking = false; // after a failure we first ask where to go on from, which sends nothing
  const show = (sent: number) => onProgress(Math.min(100, Math.floor((sent / file.size) * 100)));
  for (;;) {
    if (signal.aborted) return { ok: false, message: "The upload was stopped." };
    if (failures > 8) return { ok: false, message: "The connection was lost for too long. Start the upload again." };
    const end = Math.min(from + PIECE, file.size), sending = !asking;
    const reply = await put(address, sending ? file.slice(from, end) : null, sending ? `bytes ${from}-${end - 1}/${file.size}` : `bytes */${file.size}`, (n) => sending && show(from + n), signal);
    if (reply && reply.status >= 200 && reply.status < 300) {
      const id = read(reply.body).id;
      show(file.size);
      return id ? { ok: true, id } : { ok: false, message: `The video was sent, but ${where} didn't say where it is.${where === "YouTube" ? " Look in YouTube Studio." : " Try again."}` };
    }
    if (reply?.status === 308) { // it has part of it and wants the rest
      const next = reply.range ? Number(reply.range.split("-")[1]) + 1 : sending ? end : 0;
      if (next > from) failures = 0; else if (sending) failures++;
      from = next; asking = false; show(from);
    } else if (reply && reply.status < 500 && reply.status !== 429) {
      return { ok: false, message: reply.status === 404 || reply.status === 410 ? `${where} closed this upload. Start it again.` : read(reply.body).error?.message || `${where} refused the file (error ${reply.status}).` };
    } else {
      failures++; asking = true;
      if (!signal.aborted) await new Promise((r) => setTimeout(r, Math.min(30_000, 1000 * 2 ** failures)));
    }
  }
}
