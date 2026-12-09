"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { Contacts } from "@/lib/types";
import { rememberContacts } from "./PrivateContacts";

interface Props {
  matchId: string;
  questions: string[];
  attemptsLeft: number;
}

interface AnswerResponse {
  error?: string;
  match?: { lastFeedback: string | null };
  contacts?: Contacts | null;
}

/** Submit answers; keep released contacts in this session. Returns the message to announce. */
async function sendAnswers(matchId: string, answers: string[]): Promise<string> {
  const res = await fetch(`/api/matches/${matchId}/answers`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answers }),
  });
  const body = (await res.json()) as AnswerResponse;
  if (body.contacts) rememberContacts(matchId, body.contacts);
  return body.error ?? body.match?.lastFeedback ?? "Answers recorded.";
}

/** Ownership interrogation: the claimant answers the agent's questions. */
export function VerifyForm({ matchId, questions, attemptsLeft }: Props) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const answers = questions.map((_, i) => String(data.get(`a${i}`) ?? ""));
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
            maxLength={200}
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

/** Final recovery step: either party confirms the item is back with its owner. */
export function ConfirmReturn({ matchId }: { matchId: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      const res = await fetch(`/api/matches/${matchId}/return`, { method: "POST" });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      setMessage(body.error ?? "Case closed. Thank you for returning it!");
      router.refresh();
    } catch {
      setMessage("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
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
