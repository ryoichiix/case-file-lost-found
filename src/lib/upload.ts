export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export type AllowedImageType = "image/jpeg" | "image/png" | "image/webp";

/** Detect the real image type from its leading bytes; never trust the declared MIME type. */
export function sniffImageType(bytes: Uint8Array): AllowedImageType | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a
  ) {
    return "image/png";
  }
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

export type UploadCheck =
  | { ok: true; type: AllowedImageType }
  | { ok: false; error: string };

export function checkUpload(bytes: Uint8Array): UploadCheck {
  if (bytes.length === 0) return { ok: false, error: "The photo is empty." };
  if (bytes.length > MAX_UPLOAD_BYTES) return { ok: false, error: "The photo must be under 4 MB." };
  const type = sniffImageType(bytes);
  if (!type) return { ok: false, error: "Only JPEG, PNG or WebP photos are accepted." };
  return { ok: true, type };
}
