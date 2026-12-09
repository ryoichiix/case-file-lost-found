import type { Contacts, Match, PublicMatch, PublicReport, Report } from "@/lib/types";

/**
 * Client-safe copy of a report, built from an explicit allow-list: a field added to
 * `Report` later (for example another secret) is never exposed by default.
 */
export function toPublicReport(report: Report): PublicReport {
  return {
    id: report.id,
    kind: report.kind,
    title: report.title,
    description: report.description,
    placeId: report.placeId,
    occurredAt: report.occurredAt,
    createdAt: report.createdAt,
    imageUrl: report.imageUrl,
    attributes: report.attributes,
    status: report.status,
    timeline: report.timeline,
  };
}

const UNLOCKED: ReadonlySet<Match["status"]> = new Set([
  "verified",
  "handover-arranged",
  "returned",
]);

/**
 * Contacts are released only in the response to a successful verification, to the
 * claimant who passed it. Case pages never include them, so other visitors cannot see them.
 */
export function revealContacts(
  match: Match,
  lost: Report | null,
  found: Report | null,
): Contacts | null {
  if (!UNLOCKED.has(match.status) || !lost || !found) return null;
  return { owner: lost.contact, finder: found.contact };
}

/** Client-safe copy of a match, built from an explicit allow-list (no claim key hash). */
export function toPublicMatch(match: Match): PublicMatch {
  return {
    id: match.id,
    lostId: match.lostId,
    foundId: match.foundId,
    score: match.score,
    status: match.status,
    questions: match.questions,
    attemptsUsed: match.attemptsUsed,
    maxAttempts: match.maxAttempts,
    lastFeedback: match.lastFeedback,
    handover: match.handover,
    createdAt: match.createdAt,
  };
}
