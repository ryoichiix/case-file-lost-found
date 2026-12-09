import {
  MAX_VERIFICATION_ATTEMPTS,
  STATUS_LABEL,
  STATUS_ORDER,
  suggestHandover,
} from "@/lib/recovery";
import { percent } from "@/lib/format";
import { scoreMatch } from "@/lib/matching/score";
import { HOUR_MS, MINUTE_MS } from "@/lib/time";
import type { AgentRun, CaseStatus, CaseEvent, Match, CaseNotification, Report } from "@/lib/types";
import type { Repository } from "@/server/repo/types";
import { SEED_PAIRS, SEED_REPORTS, type SeedItem, type SeedPair } from "./data";

const STEP_MS = 30 * MINUTE_MS;

const hoursAgo = (now: number, hours: number): string =>
  new Date(now - hours * HOUR_MS).toISOString();

/** Timeline up to `status`, one stage every 30 minutes from `start`. */
function buildTimeline(status: CaseStatus, start: string): CaseEvent[] {
  const t0 = Date.parse(start);
  return STATUS_ORDER.slice(0, STATUS_ORDER.indexOf(status) + 1).map((stage, i) => ({
    at: new Date(t0 + i * STEP_MS).toISOString(),
    status: stage,
    note: STATUS_LABEL[stage],
  }));
}

function toReport(s: SeedItem, now: number): Report {
  const createdAt = hoursAgo(now, s.hoursAgo - 1);
  return {
    id: s.id,
    kind: s.kind,
    title: s.title,
    description: s.description,
    placeId: s.placeId,
    occurredAt: hoursAgo(now, s.hoursAgo),
    createdAt,
    imageUrl: `/seed/${s.image}.svg`,
    attributes: {
      category: s.category,
      colours: s.colours,
      brand: s.brand,
      distinguishingMarks: s.marks,
      condition: "good",
      summary: s.description,
      altText: `Illustration: ${s.title.toLowerCase()} (${s.colours.join(" and ")})`,
    },
    hiddenDetails: s.hidden,
    contact: s.contact,
    status: s.status,
    timeline: buildTimeline(s.status, createdAt),
    embedding: null,
    accessKeyHash: null,
  };
}

function required(reports: ReadonlyMap<string, Report>, id: string): Report {
  const report = reports.get(id);
  if (!report) throw new Error(`Seed data references unknown report ${id}`);
  return report;
}

function buildMatch(pair: SeedPair, reports: ReadonlyMap<string, Report>, now: number): Match {
  const lost = required(reports, pair.lostId);
  const found = required(reports, pair.foundId);
  const verified = pair.status !== "verifying";
  return {
    id: pair.matchId,
    lostId: pair.lostId,
    foundId: pair.foundId,
    score: scoreMatch(lost, found),
    status: pair.status,
    questions: pair.questions,
    attemptsUsed: verified ? 1 : 0,
    maxAttempts: MAX_VERIFICATION_ATTEMPTS,
    lastFeedback: verified ? "Ownership verified." : null,
    handover: verified ? suggestHandover(found, new Date(now)) : null,
    createdAt: found.createdAt,
    claimKeyHash: null,
  };
}

function buildRun(match: Match, now: number): AgentRun {
  const at = new Date(now).toISOString();
  return {
    id: `run-${match.id}`,
    reportId: match.foundId,
    planner: "demo",
    createdAt: at,
    summary: `Matched ${match.foundId} to ${match.lostId} at ${percent(match.score.total)} and opened ownership verification.`,
    steps: [
      {
        step: 1,
        tool: "search_candidates",
        input: "{}",
        output: `Top candidate ${match.lostId} scored ${match.score.total}.`,
        at,
      },
      {
        step: 2,
        tool: "open_verification",
        input: JSON.stringify({ candidateId: match.lostId }),
        output: `Opened ${match.id} with ${match.questions.length} questions; owner and finder notified.`,
        at,
      },
      {
        step: 3,
        tool: "finish",
        input: "{}",
        output: "Owner and finder notified; awaiting ownership answers.",
        at,
      },
    ],
  };
}

/** Id of the one notification each seeded match starts with. */
export const seedNoteId = (matchId: string): string => `seed-note-${matchId}`;

function buildNotification(match: Match, now: number): CaseNotification {
  return {
    id: seedNoteId(match.id),
    reportId: match.lostId,
    message: `A found item matches your report (${percent(match.score.total)} confidence). Answer the ownership questions to unlock the handover.`,
    createdAt: new Date(now).toISOString(),
    read: false,
  };
}

/** Load demo cases so a first-time visitor sees every stage of the recovery workflow. */
export async function seedRepository(repo: Repository, now: number = Date.now()): Promise<void> {
  const reports = new Map(SEED_REPORTS.map((s) => [s.id, toReport(s, now)]));
  for (const report of reports.values()) await repo.saveReport(report);
  for (const pair of SEED_PAIRS) {
    const match = buildMatch(pair, reports, now);
    await repo.saveMatch(match);
    await repo.saveRun(buildRun(match, now));
    await repo.addNotification(buildNotification(match, now));
  }
}
