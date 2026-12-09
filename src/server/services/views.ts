import type { Contacts, Match, PublicReport, Report } from "@/lib/types";

/** Strip secrets before anything leaves the server. */
export function toPublicReport(report: Report): PublicReport {
  const { hiddenDetails: _hidden, contact: _contact, embedding: _embedding, ...rest } = report;
  void _hidden;
  void _contact;
  void _embedding;
  return rest;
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
