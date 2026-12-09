export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export type AllowedImageType = "image/jpeg" | "image/png" | "image/webp";

/** File signatures: bytes that must appear at a given offset. */
const SIGNATURES: readonly {
  type: AllowedImageType;
  parts: readonly (readonly [number, string])[];
}[] = [
  { type: "image/jpeg", parts: [[0, "\xff\xd8\xff"]] },
  { type: "image/png", parts: [[0, "\x89PNG\r\n"]] },
  {
    type: "image/webp",
    parts: [
      [0, "RIFF"],
      [8, "WEBP"],
    ],
  },
];

function hasBytes(bytes: Uint8Array, offset: number, expected: string): boolean {
  return [...expected].every((ch, i) => bytes[offset + i] === ch.charCodeAt(0));
}

/** Detect the real image type from its leading bytes; never trust the declared MIME type. */
export function sniffImageType(bytes: Uint8Array): AllowedImageType | null {
  if (bytes.length < 12) return null;
  const match = SIGNATURES.find(({ parts }) =>
    parts.every(([offset, expected]) => hasBytes(bytes, offset, expected)),
  );
  return match?.type ?? null;
}

export type UploadCheck = { ok: true; type: AllowedImageType } | { ok: false; error: string };

export function checkUpload(bytes: Uint8Array): UploadCheck {
  if (bytes.length === 0) return { ok: false, error: "The photo is empty." };
  if (bytes.length > MAX_UPLOAD_BYTES) return { ok: false, error: "The photo must be under 4 MB." };
  const type = sniffImageType(bytes);
  if (!type) return { ok: false, error: "Only JPEG, PNG or WebP photos are accepted." };
  return { ok: true, type };
}
