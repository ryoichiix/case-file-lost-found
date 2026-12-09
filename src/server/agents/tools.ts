import {
  MATCH_THRESHOLD,
  describeForMatching,
  oppositeKind,
  orientPair,
  rankCandidates,
  type RankedCandidate,
} from "@/lib/matching/score";
import { percent } from "@/lib/format";
import { advance, MAX_VERIFICATION_ATTEMPTS } from "@/lib/recovery";
import type { Match, Report } from "@/lib/types";
import { embedTexts } from "@/server/gemini/embed";
import type { Repository } from "@/server/repo/types";
import { generateQuestions } from "./interrogator";

export const MAX_VERIFICATIONS_PER_RUN = 2;

export interface ToolContext {
  repo: Repository;
  subject: Report;
  candidates: RankedCandidate[];
  opened: string[];
  now: () => Date;
}

/** Tool declarations exposed to Gemini function calling. */
export const TOOL_DECLARATIONS = [
  {
    name: "search_candidates",
    description:
      "Search open reports of the opposite kind and return the best candidates with an explainable score (semantic, attributes, time, location).",
    parametersJsonSchema: { type: "object", properties: {} },
  },
  {
    name: "open_verification",
    description: `Open an ownership verification for a candidate returned by search_candidates. Only allowed when its total score is at least ${MATCH_THRESHOLD}. Generates private ownership questions and notifies the owner.`,
    parametersJsonSchema: {
      type: "object",
      properties: { candidateId: { type: "string" } },
      required: ["candidateId"],
    },
  },
  {
    name: "finish",
    description: "End the investigation with a one-sentence summary for the case file.",
    parametersJsonSchema: {
      type: "object",
      properties: { summary: { type: "string" } },
      required: ["summary"],
    },
  },
] as const;

/** Embed every candidate that lacks a vector in one batched call, and persist the results. */
async function ensureEmbeddings(repo: Repository, reports: Report[]): Promise<Report[]> {
  const missing = reports.filter((r) => !r.embedding);
  const vectors = await embedTexts(missing.map(describeForMatching));
  const filled = new Map<string, Report>();
  for (const [i, r] of missing.entries()) {
    const embedding = vectors[i];
    // Re-read after the slow model call so a concurrent status change is never overwritten.
    const current = embedding ? await repo.getReport(r.id) : null;
    if (!embedding || !current) continue;
    const updated = { ...current, embedding };
    filled.set(r.id, updated);
    await repo.saveReport(updated);
  }
  return reports.map((r) => filled.get(r.id) ?? r);
}

/** Tool: rank open reports of the opposite kind and return the explainable scores. */
export async function searchCandidates(ctx: ToolContext): Promise<string> {
  // Category-mismatched candidates are capped below the threshold by the scorer, so only
  // same-category open reports can ever qualify. Querying them directly keeps old cases
  // searchable no matter how many newer, unrelated reports exist.
  const pool = await ctx.repo.openCandidates(
    oppositeKind(ctx.subject.kind),
    ctx.subject.attributes.category,
  );
  const embedded = await ensureEmbeddings(ctx.repo, pool);
  ctx.candidates = rankCandidates(ctx.subject, embedded);
  if (ctx.candidates.length === 0) return "No open reports of the opposite kind.";
  return JSON.stringify(
    ctx.candidates.map((c) => ({
      candidateId: c.id,
      total: c.score.total,
      signals: c.score.signals,
      reasons: c.score.reasons,
    })),
  );
}

async function notify(
  repo: Repository,
  reportId: string,
  message: string,
  at: string,
): Promise<void> {
  await repo.addNotification({
    id: `note-${crypto.randomUUID()}`,
    reportId,
    message,
    createdAt: at,
    read: false,
  });
}

async function markVerifying(repo: Repository, report: Report, at: string): Promise<void> {
  let r = advance(report, "candidate-found", "The detective agent found a likely match.", at);
  r = advance(r, "verifying", "Ownership questions sent to the owner.", at);
  await repo.saveReport(r);
}

/** Server-enforced guardrails: the model can only open verifications the rules allow. */
export async function openVerification(ctx: ToolContext, candidateId: string): Promise<string> {
  const candidate = ctx.candidates.find((c) => c.id === candidateId);
  if (!candidate) return "Rejected: candidate was not returned by search_candidates.";
  if (candidate.score.total < MATCH_THRESHOLD) return "Rejected: score below the match threshold.";
  if (ctx.opened.includes(candidateId)) return "Already opened for this candidate.";
  if (ctx.opened.length >= MAX_VERIFICATIONS_PER_RUN) {
    return "Rejected: verification limit reached.";
  }
  const other = await ctx.repo.getReport(candidateId);
  if (!other) return "Rejected: candidate no longer exists.";
  const [lost, found] = orientPair(ctx.subject, other);
  const at = ctx.now().toISOString();
  const match: Match = {
    id: `match-${crypto.randomUUID()}`,
    lostId: lost.id,
    foundId: found.id,
    score: candidate.score,
    status: "verifying",
    questions: await generateQuestions(lost, found),
    attemptsUsed: 0,
    maxAttempts: MAX_VERIFICATION_ATTEMPTS,
    lastFeedback: null,
    handover: null,
    createdAt: at,
    claimKeyHash: null,
  };
  await ctx.repo.saveMatch(match);
  for (const id of [lost.id, found.id]) {
    const current = await ctx.repo.getReport(id);
    if (current) await markVerifying(ctx.repo, current, at);
  }
  const pct = percent(candidate.score.total);
  await notify(
    ctx.repo,
    lost.id,
    `Possible match found (${pct}). Answer ${match.questions.length} ownership questions to claim it.`,
    at,
  );
  await notify(
    ctx.repo,
    found.id,
    `A possible owner was found (${pct}). They are now verifying ownership.`,
    at,
  );
  ctx.opened.push(candidateId);
  return `Opened verification ${match.id} with ${match.questions.length} questions; owner and finder notified.`;
}
