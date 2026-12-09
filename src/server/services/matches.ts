import { advance, canAdvance, reopen, suggestHandover } from "@/lib/recovery";
import type { CaseStatus, Handover, Match, Report } from "@/lib/types";
import type { FinalVerdict } from "@/lib/verification/grade";
import { hashKey, keyMatches } from "@/server/access";
import { gradeAnswers } from "@/server/agents/interrogator";
import type { DecisionChange, MatchChange, Repository } from "@/server/repo/types";

type ServiceResult<T> = { ok: true; value: T } | { ok: false; status: number; error: string };

type MatchEvent = "verified" | "rejected" | "returned";

async function advanceBoth(
  repo: Repository,
  match: Match,
  to: CaseStatus,
  note: string,
): Promise<void> {
  const at = new Date().toISOString();
  for (const id of [match.lostId, match.foundId]) {
    // Guarded write: never clobbers a concurrent change, and a repeat is a no-op.
    await repo.updateReport(id, (r) =>
      canAdvance(r.status, to) ? advance(r, to, note, at) : null,
    );
  }
}

/** One notification per party per event. Deterministic ids make retries idempotent. */
async function notifyBoth(
  repo: Repository,
  match: Match,
  event: MatchEvent,
  message: string,
): Promise<void> {
  const at = new Date().toISOString();
  for (const reportId of [match.lostId, match.foundId]) {
    await repo.addNotification({
      id: `note-${match.id}-${event}-${reportId}`,
      reportId,
      message,
      createdAt: at,
      read: false,
    });
  }
}

/** Use up one attempt, only while the match is still awaiting verification. */
const reserveAttempt: MatchChange = (m) =>
  m.status === "verifying" && m.attemptsUsed < m.maxAttempts
    ? {
        ...m,
        // Matches stored before graded attempts were tracked had no answers in flight
        // between requests, so every attempt used so far has already been graded.
        attemptsGraded: m.attemptsGraded ?? m.attemptsUsed,
        attemptsUsed: m.attemptsUsed + 1,
      }
    : null;

/**
 * Apply a grading result. Guarded: a result that arrives after the match was already
 * decided (verified or rejected by a concurrent request) changes nothing.
 */
function applyVerdict(
  verdict: FinalVerdict,
  handover: Handover | null,
  claimKeyHash: string,
): MatchChange {
  return (m) => {
    if (m.status !== "verifying") return null;
    const graded = { ...m, attemptsGraded: (m.attemptsGraded ?? 0) + 1 };
    if (verdict.passed) {
      return {
        ...graded,
        status: "handover-arranged",
        handover,
        claimKeyHash,
        lastFeedback: verdict.feedback,
      };
    }
    // Reject only when every admitted attempt has been graded: a pass may still be pending.
    if (graded.attemptsGraded >= m.maxAttempts) {
      return {
        ...graded,
        status: "rejected",
        lastFeedback:
          "Verification failed after the maximum number of attempts. The case stays open for the true owner.",
      };
    }
    return { ...graded, lastFeedback: verdict.feedback };
  };
}

const ALREADY_CLAIMED: FinalVerdict = {
  passed: false,
  feedback: "This item has already been handed over to a verified owner.",
};

/**
 * The whole verification decision as one atomic change over the match and both reports:
 * a passing answer wins only if neither report is already reserved by another match, and
 * the win reserves both. A duplicate or late answer on a decided match changes nothing.
 */
function decide(
  verdict: FinalVerdict,
  handover: Handover | null,
  claimKeyHash: string,
): DecisionChange {
  return ({ match, lost, found }) => {
    const taken = [lost, found].some((r) => (r.claimedBy ?? match.id) !== match.id);
    const effective = verdict.passed && taken ? ALREADY_CLAIMED : verdict;
    const next = applyVerdict(effective, handover, claimKeyHash)(match);
    if (!next) return null;
    if (next.status !== "handover-arranged") return { match: next, lost, found };
    return {
      match: next,
      lost: { ...lost, claimedBy: next.id },
      found: { ...found, claimedBy: next.id },
    };
  };
}

/** Close the case, only from the handover-arranged state. */
const markReturned: MatchChange = (m) =>
  m.status === "handover-arranged" ? { ...m, status: "returned" } : null;

async function onVerified(repo: Repository, match: Match): Promise<void> {
  const place = match.handover?.placeName ?? "a staffed public desk";
  await advanceBoth(repo, match, "verified", "Owner answered the ownership questions correctly.");
  await advanceBoth(repo, match, "handover-arranged", `Handover suggested at ${place}.`);
  const spot = match.handover?.spot ?? "the staffed desk";
  const when = match.handover?.window ?? "";
  await notifyBoth(
    repo,
    match,
    "verified",
    `Ownership verified. Meet at ${spot}, ${place}, ${when}.`,
  );
}

interface AnswerOutcome {
  match: Match;
  /** Returned once, only to the claimant whose answers passed. */
  claimKey: string | null;
}

const fail = (status: number, error: string) => ({ ok: false, status, error }) as const;

/** Load the match and the finder's report, checking the match still awaits verification. */
async function loadForGrading(
  repo: Repository,
  matchId: string,
): Promise<ServiceResult<{ match: Match; found: Report }>> {
  const match = await repo.getMatch(matchId);
  if (!match) return fail(404, "Match not found.");
  if (match.status !== "verifying") return fail(409, "This match is not awaiting verification.");
  const found = await repo.getReport(match.foundId);
  if (!found) return fail(404, "Found report missing.");
  return { ok: true, value: { match, found } };
}

/** Side effects of a committed decision; only the request that made it runs them. */
async function announce(repo: Repository, committed: Match | null): Promise<void> {
  if (committed?.status === "handover-arranged") await onVerified(repo, committed);
  if (committed?.status === "rejected") {
    await reopenIfIdle(repo, committed);
    const message = "A claim failed ownership verification. The case remains open.";
    await notifyBoth(repo, committed, "rejected", message);
  }
}

/** After a rejection, reopen each report that has no other live verification. */
async function reopenIfIdle(repo: Repository, rejected: Match): Promise<void> {
  const at = new Date().toISOString();
  for (const id of [rejected.lostId, rejected.foundId]) {
    const others = await repo.matchesForReport(id);
    const busy = others.some((m) => m.id !== rejected.id && m.status === "verifying");
    const report = busy ? null : await repo.getReport(id);
    if (report) {
      await repo.saveReport(reopen(report, "Claim rejected; the case is open again.", at));
    }
  }
}

/**
 * Grade one admitted attempt and commit the result. A passing answer must also win the
 * item (one handover per physical item); returns the committed match and the claim key
 * only when this attempt is the one that verified ownership.
 */
async function gradeAndCommit(
  repo: Repository,
  { match, found }: { match: Match; found: Report },
  answers: string[],
  claimKey: string,
): Promise<{ committed: Match | null; won: boolean }> {
  const verdict = await gradeAnswers(match.questions, answers, found.hiddenDetails);
  const change = decide(verdict, suggestHandover(found, new Date()), hashKey(claimKey));
  const committed = (await repo.decideMatch(match.id, change))?.match ?? null;
  const won =
    committed?.status === "handover-arranged" && keyMatches(claimKey, committed.claimKeyHash);
  return { committed, won };
}

/**
 * Grade the claimant's answers. The attempt is reserved atomically before grading and
 * the result is committed with a guarded transaction, so concurrent answers can neither
 * exceed the attempt limit nor overwrite a decision that was already made.
 */
export async function submitAnswers(
  repo: Repository,
  matchId: string,
  { answers, claimKey }: { answers: string[]; claimKey: string },
): Promise<ServiceResult<AnswerOutcome>> {
  const loaded = await loadForGrading(repo, matchId);
  if (!loaded.ok) return loaded;
  const { match } = loaded.value;
  if (answers.length !== match.questions.length) return fail(400, "Answer every question once.");
  if (!(await repo.updateMatch(matchId, reserveAttempt))) return fail(429, "No attempts left.");
  const { committed, won } = await gradeAndCommit(repo, loaded.value, answers, claimKey);
  await announce(repo, committed);
  // If another request decided the match first, report that stored decision as it is.
  const current = committed ?? (await repo.getMatch(matchId)) ?? match;
  return { ok: true, value: { match: current, claimKey: won ? claimKey : null } };
}

/**
 * Recover a successful verification after an interrupted response or a partial write.
 * The claimant proves themselves with the claim key their own browser generated (only
 * its hash is stored); the idempotent side effects are completed and the result returned.
 */
export async function recoverClaim(
  repo: Repository,
  matchId: string,
  claimKey: string,
): Promise<ServiceResult<Match>> {
  const match = await repo.getMatch(matchId);
  if (!match) return fail(404, "Match not found.");
  if (!keyMatches(claimKey, match.claimKeyHash)) return fail(403, "This claim key does not match.");
  if (match.status === "handover-arranged") await onVerified(repo, match);
  return { ok: true, value: match };
}

/** A caller is a participant if a key matches the owner's, the finder's or the claimant's. */
async function isParticipant(repo: Repository, match: Match, keys: string[]): Promise<boolean> {
  const [lost, found] = await Promise.all([
    repo.getReport(match.lostId),
    repo.getReport(match.foundId),
  ]);
  const hashes = [lost?.accessKeyHash, found?.accessKeyHash, match.claimKeyHash];
  return keys.some((key) => hashes.some((hash) => keyMatches(key, hash)));
}

/**
 * Close the case once the item is back with its owner. Only a participant (owner,
 * finder or verified claimant) may confirm. Retrying after success is a no-op.
 */
export async function confirmReturn(
  repo: Repository,
  matchId: string,
  keys: string[],
): Promise<ServiceResult<Match>> {
  const match = await repo.getMatch(matchId);
  if (!match) return fail(404, "Match not found.");
  if (!(await isParticipant(repo, match, keys))) {
    return fail(403, "Only the owner, the finder or the verified claimant can confirm.");
  }
  // A retry after a partial failure finds the match already returned and finishes the
  // remaining (idempotent) report and notification writes.
  const updated =
    (await repo.updateMatch(matchId, markReturned)) ??
    ((await repo.getMatch(matchId))?.status === "returned" ? await repo.getMatch(matchId) : null);
  if (!updated) return fail(409, "A handover must be arranged before confirming the return.");
  await advanceBoth(repo, updated, "returned", "Item returned to its owner. Case closed.");
  await notifyBoth(repo, updated, "returned", "Case closed: the item is back with its owner.");
  return { ok: true, value: updated };
}
