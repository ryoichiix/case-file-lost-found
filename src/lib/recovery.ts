import { getPlace } from "@/lib/places";
import type { CaseEvent, CaseStatus, Handover, Report } from "@/lib/types";

/** Ordered recovery stages shown on every case timeline. */
export const STATUS_ORDER: readonly CaseStatus[] = [
  "reported",
  "candidate-found",
  "verifying",
  "verified",
  "handover-arranged",
  "returned",
];

export const STATUS_LABEL: Record<CaseStatus, string> = {
  reported: "Reported",
  "candidate-found": "Candidate found",
  verifying: "Verifying ownership",
  verified: "Ownership verified",
  "handover-arranged": "Handover arranged",
  returned: "Returned to owner",
};

/** Status only ever moves forward. */
export function canAdvance(from: CaseStatus, to: CaseStatus): boolean {
  return STATUS_ORDER.indexOf(to) > STATUS_ORDER.indexOf(from);
}

export function advance(report: Report, to: CaseStatus, note: string, at: string): Report {
  if (!canAdvance(report.status, to)) return report;
  const event: CaseEvent = { at, status: to, note };
  return { ...report, status: to, timeline: [...report.timeline, event] };
}

/** Daylight hours only: handovers are suggested between 10:00 and 18:00 local time. */
const HANDOVER_START_HOUR = 10;
const HANDOVER_END_HOUR = 18;
const IST_OFFSET_MINUTES = 330;

function nextDaylightSlot(now: Date): { start: Date; end: Date } {
  const local = new Date(now.getTime() + IST_OFFSET_MINUTES * 60_000);
  const day = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
  // Always give at least a few hours' notice; roll to tomorrow after 14:00.
  if (local.getUTCHours() >= HANDOVER_END_HOUR - 4) day.setUTCDate(day.getUTCDate() + 1);
  const toUtc = (hour: number) =>
    new Date(day.getTime() + hour * 3_600_000 - IST_OFFSET_MINUTES * 60_000);
  return { start: toUtc(HANDOVER_START_HOUR), end: toUtc(HANDOVER_END_HOUR) };
}

/**
 * Suggest a safe, staffed public handover point: the found location's staffed desk,
 * in a daylight window.
 */
export function suggestHandover(found: Pick<Report, "placeId">, now: Date): Handover | null {
  const place = getPlace(found.placeId);
  if (!place) return null;
  const { start, end } = nextDaylightSlot(now);
  const fmt = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  const endFmt = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
  });
  return {
    placeId: place.id,
    placeName: place.name,
    spot: place.safeHandover,
    window: `${fmt.format(start)} – ${endFmt.format(end)} IST`,
  };
}

/** Mask a contact so a candidate match can show "who" without exposing details. */
export function maskContact(contact: string): string {
  if (contact.length <= 4) return "••••";
  return `${contact.slice(0, 2)}${"•".repeat(Math.min(8, contact.length - 4))}${contact.slice(-2)}`;
}
