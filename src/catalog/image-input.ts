/** The browser shrinks an image before upload, so a photo from a phone ends up far below this. */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export type ImageInput = { contentType: string; data: Buffer };

/** What to do with a Variant's image: undefined keeps it, null removes it, an image replaces it. */
export type ImageChange = ImageInput | null | undefined;

/** Reads an image from a form: a file, or a second field that asks to remove the saved one. */
export async function parseImage(
  formData: FormData,
  field = "image",
  removeField = "removeImage",
): Promise<{ image: ImageChange; error?: undefined } | { image?: undefined; error: string }> {
  const file = formData.get(field);
  // A browser sends an empty file when none was chosen.
  if (!(file instanceof File) || file.size === 0) {
    return { image: formData.get(removeField) === "on" ? null : undefined };
  }
  if (file.size > MAX_IMAGE_BYTES) return { error: "התמונה גדולה מדי. אפשר להעלות עד 4MB." };

  const data = Buffer.from(await file.arrayBuffer());
  const contentType = detectImageType(data);
  if (!contentType) return { error: "אפשר להעלות רק תמונות JPG, PNG או WebP." };
  return { image: { contentType, data } };
}

/**
 * Tells the type from the first bytes, because the name and type that a browser sends can be
 * anything. SVG is left out on purpose: it can carry scripts.
 */
export function detectImageType(data: Buffer): string | undefined {
  const startsWith = (bytes: string, at = 0) =>
    data.subarray(at, at + bytes.length).equals(Buffer.from(bytes, "latin1"));
  if (startsWith("\xff\xd8\xff")) return "image/jpeg";
  if (startsWith("\x89PNG\r\n\x1a\n")) return "image/png";
  if (startsWith("RIFF") && startsWith("WEBP", 8)) return "image/webp";
  return undefined;
}
