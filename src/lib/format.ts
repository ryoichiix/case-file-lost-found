import { DISPLAY_TIME_ZONE } from "@/lib/time";
import { getPlace } from "@/lib/places";

const WHEN = new Intl.DateTimeFormat("en-IN", {
  timeZone: DISPLAY_TIME_ZONE,
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

/** "Thu, 10 Dec, 10:00 am" in IST; built once and reused. */
export const DAY_AND_TIME = new Intl.DateTimeFormat("en-IN", {
  timeZone: DISPLAY_TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

/** "6:00 pm" in IST. */
export const TIME_ONLY = new Intl.DateTimeFormat("en-IN", {
  timeZone: DISPLAY_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
});

/** Human-readable date and time in India Standard Time. */
export function formatWhen(iso: string): string {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? "unknown time" : `${WHEN.format(t)} IST`;
}

/** A 0–1 ratio as a whole percentage, e.g. 0.953 → "95%". */
export function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** Display name of a known place id. */
export function placeName(placeId: string): string {
  return getPlace(placeId)?.name ?? "Unknown place";
}
