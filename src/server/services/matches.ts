import { advance, suggestHandover } from "@/lib/recovery";
import type { CaseStatus, Match } from "@/lib/types";
import { gradeAnswers } from "@/server/agents/interrogator";
import type { Repository } from "@/server/repo/types";

export type ServiceResult<T> =
  { ok: true; value: T } | { ok: false; status: number; error: string };

async function advanceBoth(repo: Repository, match: Match, to: CaseStatus, note: string) {
  const at = new Date().toISOString();
  for (const id of [match.lostId, match.foundId]) {
    const report = await repo.getReport(id);
    if (report) await repo.saveReport(advance(report, to, note, at));
  }
}

async function notifyBoth(repo: Repository, match: Match, message: string) {
  const at = new Date().toISOString();
  for (const reportId of [match.lostId, match.foundId]) {
    await repo.addNotification({
      id: `note-${crypto.randomUUID()}`,
      reportId,
      message,
      createdAt: at,
      read: false,
    });
  }
}

/**
 * Grade the claimant's answers. On success the agent immediately arranges a safe
 * handover (verified -> handover-arranged) and notifies both parties.
 */
export async function submitAnswers(
  repo: Repository,
  matchId: string,
  answers: string[],
): Promise<ServiceResult<Match>> {
  const match = await repo.getMatch(matchId);
  if (!match) return { ok: false, status: 404, error: "Match not found." };
  if (match.status !== "verifying")
    return { ok: false, status: 409, error: "This match is not awaiting verification." };
  const found = await repo.getReport(match.foundId);
  if (!found) return { ok: false, status: 404, error: "Found report missing." };
  // Reserve the attempt before grading so parallel requests cannot exceed the limit.
  const reserved = await repo.reserveAttempt(matchId);
  if (!reserved) return { ok: false, status: 429, error: "No attempts left." };

  const verdict = await gradeAnswers(match.questions, answers, found.hiddenDetails);
  const { attemptsUsed } = reserved;
  let updated: Match = { ...reserved, lastFeedback: verdict.feedback };
  if (verdict.passed) {
    updated = {
      ...updated,
      status: "handover-arranged",
      handover: suggestHandover(found, new Date()),
    };
    await advanceBoth(repo, match, "verified", "Owner answered the ownership questions correctly.");
    await advanceBoth(
      repo,
      match,
      "handover-arranged",
      `Handover suggested at ${updated.handover?.placeName ?? "a staffed public desk"}.`,
    );
    await notifyBoth(
      repo,
      match,
      `Ownership verified. Meet at ${updated.handover?.spot ?? "the staffed desk"}, ${updated.handover?.placeName ?? ""}, ${updated.handover?.window ?? ""}.`,
    );
  } else if (attemptsUsed >= match.maxAttempts) {
    updated = {
      ...updated,
      status: "rejected",
      lastFeedback:
        "Verification failed after the maximum number of attempts. The case stays open for the true owner.",
    };
    await notifyBoth(repo, match, "A claim failed ownership verification. The case remains open.");
  }
  await repo.saveMatch(updated);
  return { ok: true, value: updated };
}

/** Close the case once the item is back with its owner. */
export async function confirmReturn(
  repo: Repository,
  matchId: string,
): Promise<ServiceResult<Match>> {
  const match = await repo.getMatch(matchId);
  if (!match) return { ok: false, status: 404, error: "Match not found." };
  if (match.status !== "handover-arranged") {
    return {
      ok: false,
      status: 409,
      error: "A handover must be arranged before confirming the return.",
    };
  }
  const updated: Match = { ...match, status: "returned" };
  await repo.saveMatch(updated);
  await advanceBoth(repo, match, "returned", "Item returned to its owner. Case closed.");
  await notifyBoth(repo, match, "Case closed: the item is back with its owner.");
  return { ok: true, value: updated };
}
