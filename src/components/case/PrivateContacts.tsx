"use client";

import { useEffect, useState } from "react";
import { readClaimKey, readContacts, rememberContacts } from "@/components/shared/participantKeys";
import { useBrowserValue } from "@/components/shared/useBrowserValue";
import { isContacts, isRecord, parseJson } from "@/lib/guards";
import type { Contacts } from "@/lib/types";

/** Contacts saved in this session, validated because web storage is user-editable. */
function parseContacts(raw: string | null): Contacts | null {
  const value = parseJson(raw);
  return isContacts(value) ? value : null;
}

/** Ask the server again with this browser's claim key (after an interrupted response). */
async function recoverContacts(matchId: string, claimKey: string): Promise<Contacts | null> {
  const res = await fetch(`/api/matches/${matchId}/recover`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ claimKey }),
  });
  if (!res.ok) return null;
  const body: unknown = await res.json();
  const contacts = isRecord(body) ? body.contacts : null;
  return isContacts(contacts) ? contacts : null;
}

/**
 * Contacts are never part of the public case page. Only the visitor who passed
 * verification (proven by the claim key their browser generated) sees them; everyone
 * else sees a privacy note.
 */
export function PrivateContacts({ matchId }: { matchId: string }) {
  const raw = useBrowserValue(() => readContacts(matchId), null);
  const [recovered, setRecovered] = useState<Contacts | null>(null);
  const contacts = parseContacts(raw) ?? recovered;

  useEffect(() => {
    const claimKey = contacts ? null : readClaimKey(matchId);
    if (!claimKey) return;
    void recoverContacts(matchId, claimKey)
      .then((found) => {
        if (!found) return;
        rememberContacts(matchId, found);
        setRecovered(found);
      })
      .catch(() => undefined);
  }, [contacts, matchId]);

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
