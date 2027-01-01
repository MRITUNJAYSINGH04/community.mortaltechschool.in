/** Sends a picture to the site's own storage. One over 1 MB, or wider than a large screen, is made smaller here first. */
export async function uploadPicture(file: File): Promise<{ url: string } | { problem: string }> {
  const body = file.size > 900_000 ? await shrink(file).catch(() => null) : file;
  if (!body) return { problem: "That file couldn't be read as a picture. Use a JPG, PNG or WebP." };
  const reply = await fetch("/api/admin/images", { method: "POST", body }).then(async (r) => (await r.json()) as { url?: string; message?: string }, () => null).catch(() => null);
  return reply?.url ? { url: reply.url } : { problem: reply?.message ?? "We couldn't save that picture. Try again." };
}

async function shrink(file: File): Promise<Blob> {
  const picture = await createImageBitmap(file);
  for (const [width, quality] of [[2000, 0.82], [1600, 0.75], [1200, 0.65]] as const) {
    const scale = Math.min(1, width / picture.width), canvas = document.createElement("canvas");
    canvas.width = Math.round(picture.width * scale); canvas.height = Math.round(picture.height * scale);
    canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", quality));
    if (blob && blob.size <= 950_000) return blob;
  }
  throw new Error("still too big");
}
