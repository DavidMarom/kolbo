import { MAX_IMAGE_BYTES } from "@/catalog/image-input";

const MAX_SIDE = 1600;
const QUALITY = 0.85;

/**
 * Makes a photo small enough for the storefront, in the browser. Drawing it again also turns it the
 * right way up and drops hidden details, such as where it was taken. Returns undefined if the
 * browser can't read the file as an image.
 */
export async function shrinkImage(file: File): Promise<File | undefined> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return undefined;
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const encode = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY));
  let blob = await encode("image/webp");
  if (blob?.type !== "image/webp") {
    // Safari can't write WebP. JPEG has no transparency, so put white behind the image.
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    blob = await encode("image/jpeg");
  }
  if (!blob || blob.size > MAX_IMAGE_BYTES) return undefined;
  return new File([blob], "image", { type: blob.type });
}
