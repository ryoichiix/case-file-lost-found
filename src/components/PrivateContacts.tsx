"use client";

import { useSyncExternalStore } from "react";
import type { Contacts } from "@/lib/types";

const key = (matchId: string) => `case-file:contacts:${matchId}`;

/** Keep contacts only in this browser tab's session after a successful verification. */
export function rememberContacts(matchId: string, contacts: Contacts): void {
  sessionStorage.setItem(key(matchId), JSON.stringify(contacts));
}

function parseContacts(raw: string | null): Contacts | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Contacts;
  } catch {
    return null;
  }
}

const noSubscribe = () => () => {};

/**
 * Contacts are never part of the public case page. Only the visitor who passed
 * verification in this session sees them; everyone else sees a privacy note.
 */
export function PrivateContacts({ matchId }: { matchId: string }) {
  const raw = useSyncExternalStore(
    noSubscribe,
    () => sessionStorage.getItem(key(matchId)),
    () => null,
  );
  const contacts = parseContacts(raw);
  if (!contacts) {
    return (
      <p className="text-sm text-muted">
        Contact details were shared privately with the verified owner and the finder.
      </p>
    );
  }
  return (
    <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[8rem_1fr]">
      <dt className="text-muted">Owner</dt>
      <dd>{contacts.owner}</dd>
      <dt className="text-muted">Finder</dt>
      <dd>{contacts.finder}</dd>
    </dl>
  );
}
