import type { Match, PublicMatch, PublicReport, Report } from "@/lib/types";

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

/** Contacts are revealed only once ownership has been verified. */
export function toPublicMatch(
  match: Match,
  lost: Report | null,
  found: Report | null,
): PublicMatch {
  const unlocked = UNLOCKED.has(match.status) && lost && found;
  return {
    ...match,
    contacts: unlocked ? { owner: lost.contact, finder: found.contact } : null,
  };
}
