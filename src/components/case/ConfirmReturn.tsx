"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useBrowserValue } from "@/components/shared/useBrowserValue";
import { participantKeys } from "@/components/shared/participantKeys";
import { stringField } from "@/lib/guards";

interface Props {
  matchId: string;
  lostId: string;
  foundId: string;
}

/**
 * Final recovery step. Only a participant (the owner, the finder or the verified
 * claimant, identified by keys this browser received) can confirm the return.
 */
export function ConfirmReturn({ matchId, lostId, foundId }: Props) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const keys = useBrowserValue(() => participantKeys(matchId, lostId, foundId), "");

  async function confirm() {
    setBusy(true);
    try {
      const res = await fetch(`/api/matches/${matchId}/return`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keys: keys.split(" ") }),
      });
      const body: unknown = await res.json().catch(() => null);
      const error = res.ok ? null : (stringField(body, "error") ?? "The case could not be closed.");
      setMessage(error ?? "Case closed. Thank you for returning it!");
      router.refresh();
    } catch {
      setMessage("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!keys) {
    return (
      <p className="text-sm text-muted">
        The owner or the finder confirms the return from the browser they used for this case.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => void confirm()}
        disabled={busy}
        className="rounded-md bg-ok px-4 py-2 font-semibold text-ink hover:bg-paper disabled:opacity-60"
      >
        {busy ? "Closing the case…" : "Confirm the item was returned"}
      </button>
      <p role="status" aria-live="polite" className="text-sm">
        {message}
      </p>
    </div>
  );
}
