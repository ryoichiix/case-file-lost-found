import sharp from "sharp";
import { checkUpload } from "@/lib/upload";

export interface ProcessedImage {
  mimeType: "image/webp";
  base64: string;
  bytes: number;
}

const MAX_EDGE_PX = 640;

/**
 * Validate magic bytes, then re-encode: auto-rotate, downscale and convert to WebP.
 * Re-encoding drops all metadata (EXIF, GPS, XMP) because sharp only keeps it when
 * explicitly asked with withMetadata().
 */
export async function processUpload(
  bytes: Uint8Array,
): Promise<{ ok: true; image: ProcessedImage } | { ok: false; error: string }> {
  const check = checkUpload(bytes);
  if (!check.ok) return check;
  try {
    const out = await sharp(bytes, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: MAX_EDGE_PX, height: MAX_EDGE_PX, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 72 })
      .toBuffer();
    return {
      ok: true,
      image: { mimeType: "image/webp", base64: out.toString("base64"), bytes: out.length },
    };
  } catch {
    return { ok: false, error: "The photo could not be read." };
  }
}
