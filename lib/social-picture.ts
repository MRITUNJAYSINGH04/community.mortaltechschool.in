/** Instagram only takes JPEG, up to 1440 wide. This turns any picture into one in the browser, and can trim it to a shape Instagram accepts. */
export async function toJpeg(file: File, fit: boolean): Promise<File> {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!picture) return file;
  let { width, height } = picture;
  const ratio = width / height;
  if (fit && ratio < 0.8) height = Math.floor(width / 0.8);
  if (fit && ratio > 1.91) width = Math.floor(height * 1.91);
  const scale = Math.min(1, 1440 / width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale);
  const draw = canvas.getContext("2d")!;
  draw.fillStyle = "#fff"; draw.fillRect(0, 0, canvas.width, canvas.height); // see-through parts would turn black
  draw.drawImage(picture, (picture.width - width) / 2, (picture.height - height) / 2, width, height, 0, 0, canvas.width, canvas.height);
  picture.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.92));
  return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
}
