import { haversineKm } from "@/lib/geo";
import { getPlace } from "@/lib/places";
import { HOUR_MS } from "@/lib/time";
import type { PublicAttributes } from "@/lib/types";

/** Items are rarely handed in more than two weeks after being lost. */
const TIME_HORIZON_HOURS = 14 * 24;
/** Allow small clock/entry error: a "found" time slightly before "lost" is tolerated. */
const TIME_GRACE_HOURS = 2;
/** Beyond this distance a match is implausible for a city-scale item. */
const DISTANCE_HORIZON_KM = 25;

const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));

/** Cosine similarity mapped to [0, 1]. Returns 0 for empty or mismatched vectors. */
export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  a.forEach((x, i) => {
    const y = b[i] ?? 0;
    dot += x * y;
    normA += x * x;
    normB += y * y;
  });
  if (normA === 0 || normB === 0) return 0;
  return clamp01(dot / (Math.sqrt(normA) * Math.sqrt(normB)));
}

/** Lower-cased content words longer than two characters. */
export function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length > 2),
  );
}

/** Jaccard overlap of word sets. Used when embeddings are unavailable. */
export function lexicalSimilarity(a: string, b: string): number {
  const ta = tokenize(a);
  const tb = tokenize(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let shared = 0;
  for (const t of ta) if (tb.has(t)) shared++;
  return shared / (ta.size + tb.size - shared);
}

function overlap(a: readonly string[], b: readonly string[]): number {
  const sa = new Set(a.map((s) => s.toLowerCase().trim()));
  const sb = new Set(b.map((s) => s.toLowerCase().trim()));
  if (sa.size === 0 || sb.size === 0) return 0;
  let shared = 0;
  for (const v of sa) if (sb.has(v)) shared++;
  return shared / Math.min(sa.size, sb.size);
}

/** Weighted attribute agreement: category dominates, then colour, brand and marks. */
export function attributeSimilarity(a: PublicAttributes, b: PublicAttributes): number {
  if (a.category !== b.category) return 0;
  const brandA = a.brand?.toLowerCase().trim();
  const brandB = b.brand?.toLowerCase().trim();
  const brand = brandA && brandB ? (brandA === brandB ? 1 : 0) : 0.5;
  const marks = lexicalSimilarity(a.distinguishingMarks.join(" "), b.distinguishingMarks.join(" "));
  return clamp01(
    0.4 + 0.3 * overlap(a.colours, b.colours) + 0.2 * brand + 0.1 * Math.min(1, marks * 2),
  );
}

/**
 * Plausibility that an item lost at `lostAt` is the one found at `foundAt`.
 * 1 when found shortly after being lost, decaying linearly over two weeks,
 * 0 if it was found well before it was lost.
 */
export function timePlausibility(lostAt: string, foundAt: string): number {
  const gapHours = (Date.parse(foundAt) - Date.parse(lostAt)) / HOUR_MS;
  if (Number.isNaN(gapHours)) return 0;
  if (gapHours < -TIME_GRACE_HOURS) return 0;
  if (gapHours <= 0) return 0.8;
  return clamp01(1 - gapHours / TIME_HORIZON_HOURS);
}

/** Proximity of two named places, 1 when identical, 0 beyond the horizon. */
export function locationProximity(placeA: string, placeB: string): number {
  const a = getPlace(placeA);
  const b = getPlace(placeB);
  if (!a || !b) return 0;
  return clamp01(1 - haversineKm(a, b) / DISTANCE_HORIZON_KM);
}

/** Distance between two known places in kilometres, or null for an unknown place. */
export function distanceKm(placeA: string, placeB: string): number | null {
  const a = getPlace(placeA);
  const b = getPlace(placeB);
  return a && b ? haversineKm(a, b) : null;
}
