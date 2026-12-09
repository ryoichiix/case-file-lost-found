"use client";

import type { Contacts } from "@/lib/types";

/**
 * Browser-held credentials. Participant keys issued by the server (a case key when a
 * report is filed, a claim key when ownership is verified) prove participation, for
 * example to confirm the item was returned. Released contacts live only in this tab's
 * session. Every storage access tolerates storage being unavailable.
 */
const caseKey = (reportId: string) => `case-file:key:${reportId}`;
const claimKey = (matchId: string) => `case-file:claim:${matchId}`;

const contactsKey = (matchId: string) => `case-file:contacts:${matchId}`;

function store(storage: () => Storage, name: string, value: string): void {
  try {
    storage().setItem(name, value);
  } catch {
    // Storage can be unavailable (private mode); the visitor simply cannot use it later.
  }
}

/** Keep released contacts only in this tab's session, never in long-lived storage. */
export function rememberContacts(matchId: string, contacts: Contacts): void {
  store(() => sessionStorage, contactsKey(matchId), JSON.stringify(contacts));
}

/** Raw contacts JSON released to this browser in this session (callers must validate it). */
export function readContacts(matchId: string): string | null {
  try {
    return sessionStorage.getItem(contactsKey(matchId));
  } catch {
    return null;
  }
}

/** A fresh 32-character base64url credential from the browser's CSPRNG. */
export function newClaimKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_");
}

/** The claim key this browser generated for a match, if any. */
export function readClaimKey(matchId: string): string | null {
  try {
    return localStorage.getItem(claimKey(matchId));
  } catch {
    return null;
  }
}

/** Store the case key returned when this browser filed a report. */
export function rememberCaseKey(reportId: string, key: string): void {
  store(() => localStorage, caseKey(reportId), key);
}

/** Store the claim key returned when this browser passed verification. */
export function rememberClaimKey(matchId: string, key: string): void {
  store(() => localStorage, claimKey(matchId), key);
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
