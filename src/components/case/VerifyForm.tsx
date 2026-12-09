"use client";

import { useRouter } from "next/navigation";
import { useState, type SubmitEvent } from "react";
import { isContacts, isRecord, stringField } from "@/lib/guards";
import { LIMITS } from "@/lib/limits";
import {
  newClaimKey,
  readClaimKey,
  rememberClaimKey,
  rememberContacts,
} from "@/components/shared/participantKeys";

interface Props {
  matchId: string;
  questions: string[];
  attemptsLeft: number;
}

/** Submit answers; keep released contacts in this session. Returns the message to announce. */
async function sendAnswers(matchId: string, answers: string[]): Promise<string> {
  // The claim key is created and stored BEFORE the request, so an interrupted response
  // can still be recovered later from this browser.
  const claimKey = readClaimKey(matchId) ?? newClaimKey();
  rememberClaimKey(matchId, claimKey);
  const res = await fetch(`/api/matches/${matchId}/answers`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answers, claimKey }),
  });
  const body: unknown = await res.json();
  const contacts = isRecord(body) ? body.contacts : null;
  if (isContacts(contacts)) rememberContacts(matchId, contacts);
  const match = isRecord(body) ? body.match : null;
  return stringField(body, "error") ?? stringField(match, "lastFeedback") ?? "Answers recorded.";
}

/** Ownership interrogation: the claimant answers the agent's questions. */
export function VerifyForm({ matchId, questions, attemptsLeft }: Props) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(form: HTMLFormElement): Promise<void> {
    const data = new FormData(form);
    const answers = questions.map((_, i) => {
      const value = data.get(`a${i}`);
      return typeof value === "string" ? value : "";
    });
    setBusy(true);
    setMessage("The Interrogator Agent is checking your answers.");
    try {
      setMessage(await sendAnswers(matchId, answers));
      router.refresh();
    } catch {
      setMessage("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: SubmitEvent<HTMLFormElement>): void {
    e.preventDefault();
    void submit(e.currentTarget);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {questions.map((q, i) => (
        <div key={`q${i}`}>
          <label htmlFor={`${matchId}-a${i}`} className="block font-medium">
            {q}
          </label>
          <input
            id={`${matchId}-a${i}`}
            name={`a${i}`}
            required
            maxLength={LIMITS.answer.max}
            autoComplete="off"
            className="mt-1 w-full rounded-md border border-line bg-ink px-3 py-2"
          />
        </div>
      ))}
      <p className="text-sm text-muted">
        {attemptsLeft} attempt{attemptsLeft === 1 ? "" : "s"} left.
      </p>
      <button
        type="submit"
        disabled={busy}
        className="rounded-md bg-amber px-4 py-2 font-semibold text-ink hover:bg-paper disabled:opacity-60"
      >
        {busy ? "Checking…" : "Submit answers"}
      </button>
      <p role="status" aria-live="polite" className="text-sm">
        {message}
      </p>
    </form>
  );
}
