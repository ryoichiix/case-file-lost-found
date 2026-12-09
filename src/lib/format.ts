import { getPlace } from "@/lib/places";

const WHEN = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

export function formatWhen(iso: string): string {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? "unknown time" : `${WHEN.format(t)} IST`;
}

export function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function placeName(placeId: string): string {
  return getPlace(placeId)?.name ?? "Unknown place";
}
