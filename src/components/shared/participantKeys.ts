"use client";

/**
 * Participant keys issued by the server: a case key when a report is filed and a claim
 * key when ownership is verified. They stay in this browser and prove participation,
 * for example to confirm the item was returned.
 */
const caseKey = (reportId: string) => `case-file:key:${reportId}`;
const claimKey = (matchId: string) => `case-file:claim:${matchId}`;

function store(name: string, value: string): void {
  try {
    localStorage.setItem(name, value);
  } catch {
    // Storage can be unavailable (private mode); the visitor simply cannot confirm later.
  }
}

/** Store the case key returned when this browser filed a report. */
export function rememberCaseKey(reportId: string, key: string): void {
  store(caseKey(reportId), key);
}

/** Store the claim key returned when this browser passed verification. */
export function rememberClaimKey(matchId: string, key: string): void {
  store(claimKey(matchId), key);
}

/** Keys this browser holds for one match, joined into one string for stable snapshots. */
export function participantKeys(matchId: string, lostId: string, foundId: string): string {
  try {
    return [claimKey(matchId), caseKey(lostId), caseKey(foundId)]
      .map((name) => localStorage.getItem(name))
      .filter((k): k is string => Boolean(k))
      .join(" ");
  } catch {
    return "";
  }
}
