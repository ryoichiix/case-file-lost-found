import { LIMITS, MAX_UPLOAD_BYTES } from "@/lib/limits";

type AllowedImageType = "image/jpeg" | "image/png" | "image/webp";

interface Signature {
  type: AllowedImageType;
  /** Byte sequences that must appear at the given offsets. */
  checks: readonly { offset: number; bytes: readonly number[] }[];
}

/** File signatures ("magic bytes") of the accepted image formats. */
const SIGNATURES: readonly Signature[] = [
  { type: "image/jpeg", checks: [{ offset: 0, bytes: [0xff, 0xd8, 0xff] }] },
  { type: "image/png", checks: [{ offset: 0, bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a] }] },
  {
    type: "image/webp",
    checks: [
      { offset: 0, bytes: [0x52, 0x49, 0x46, 0x46] }, // "RIFF"
      { offset: 8, bytes: [0x57, 0x45, 0x42, 0x50] }, // "WEBP"
    ],
  },
];

function hasBytes(data: Uint8Array, offset: number, expected: readonly number[]): boolean {
  return expected.every((byte, i) => data[offset + i] === byte);
}

/** Detect the real image type from its leading bytes; never trust the declared MIME type. */
export function sniffImageType(data: Uint8Array): AllowedImageType | null {
  if (data.length < 12) return null;
  const match = SIGNATURES.find(({ checks }) =>
    checks.every(({ offset, bytes }) => hasBytes(data, offset, bytes)),
  );
  return match?.type ?? null;
}

type UploadCheck = { ok: true; type: AllowedImageType } | { ok: false; error: string };

/** Validate an upload's size and real type before any processing. */
export function checkUpload(bytes: Uint8Array): UploadCheck {
  if (bytes.length === 0) return { ok: false, error: "The photo is empty." };
  if (bytes.length > MAX_UPLOAD_BYTES) {
    return { ok: false, error: `The photo must be under ${LIMITS.uploadMegabytes} MB.` };
  }
  const type = sniffImageType(bytes);
  if (!type) return { ok: false, error: "Only JPEG, PNG or WebP photos are accepted." };
  return { ok: true, type };
}
