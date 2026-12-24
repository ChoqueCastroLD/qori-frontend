// Shrink a photo in the browser before uploading it. A phone picture weighs
// 4 to 8 MB and would hit the size limit; 1600 px is more than we ever show.
export async function shrinkImage(file: File, maxSide: number): Promise<File> {
  // Animated files would lose their motion, and small ones have nothing to gain.
  if (file.type === "image/gif" || file.size < 300_000) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * k);
    canvas.height = Math.round(bmp.height * k);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.86));
    return blob && blob.size < file.size ? new File([blob], "foto.webp", { type: blob.type }) : file;
  } catch {
    return file; // a format this browser can't decode: let the server judge it
  }
}
