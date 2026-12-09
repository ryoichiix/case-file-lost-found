import { DAY_AND_TIME, TIME_ONLY } from "@/lib/format";
import { getPlace } from "@/lib/places";
import { HOUR_MS, IST_OFFSET_MS } from "@/lib/time";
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

/** Wrong answers a claimant may give before the claim is rejected. */
export const MAX_VERIFICATION_ATTEMPTS = 3;

/** Stages in which a case can still be matched; verified or returned cases are settled. */
const MATCHABLE: ReadonlySet<CaseStatus> = new Set(["reported", "candidate-found", "verifying"]);

/** True while a case still needs its counterpart (nobody has proven ownership yet). */
export function isMatchable(status: CaseStatus): boolean {
  return MATCHABLE.has(status);
}

/** Status only ever moves forward. */
export function canAdvance(from: CaseStatus, to: CaseStatus): boolean {
  return STATUS_ORDER.indexOf(to) > STATUS_ORDER.indexOf(from);
}

/** Record a forward status change on a report's timeline; backward moves are ignored. */
export function advance(report: Report, to: CaseStatus, note: string, at: string): Report {
  if (!canAdvance(report.status, to)) return report;
  const event: CaseEvent = { at, status: to, note };
  return { ...report, status: to, timeline: [...report.timeline, event] };
}

/**
 * The one backward move: a failed claim puts a case that was only being verified back to
 * "reported", so it is searchable and shown as open again. Later stages are never undone.
 */
export function reopen(report: Report, note: string, at: string): Report {
  if (report.status !== "verifying" && report.status !== "candidate-found") return report;
  const event: CaseEvent = { at, status: "reported", note };
  return { ...report, status: "reported", timeline: [...report.timeline, event] };
}

/** Daylight hours only: handovers are suggested between 10:00 and 18:00 local time. */
const HANDOVER_START_HOUR = 10;
const HANDOVER_END_HOUR = 18;
/** Always give at least this much notice before a handover window starts. */
const MIN_NOTICE_HOURS = 4;

function nextDaylightSlot(now: Date): { start: Date; end: Date } {
  const local = new Date(now.getTime() + IST_OFFSET_MS);
  const day = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
  // Too late today to give enough notice: offer tomorrow's window.
  if (local.getUTCHours() >= HANDOVER_END_HOUR - MIN_NOTICE_HOURS) {
    day.setUTCDate(day.getUTCDate() + 1);
  }
  const toUtc = (hour: number): Date => new Date(day.getTime() + hour * HOUR_MS - IST_OFFSET_MS);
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
  return {
    placeId: place.id,
    placeName: place.name,
    spot: place.safeHandover,
    window: `${DAY_AND_TIME.format(start)} – ${TIME_ONLY.format(end)} IST`,
  };
}
