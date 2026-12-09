import { DAY_MS, MINUTE_MS } from "@/lib/time";
import type { CaseStatus, Report } from "@/lib/types";
import type { Repository } from "@/server/repo/types";
import { SEED_PAIRS, SEED_REPORTS } from "./data";
import { seedNoteId, seedRepository } from "./seed";

const DEMO_MAX_AGE_MS = 2 * DAY_MS;
const SEED_IDS: ReadonlySet<string> = new Set(SEED_REPORTS.map((s) => s.id));
const SEED_MATCH_IDS: ReadonlySet<string> = new Set(SEED_PAIRS.map((p) => p.matchId));
const SEED_NOTE_IDS: ReadonlySet<string> = new Set(SEED_PAIRS.map((p) => seedNoteId(p.matchId)));

/** A visitor walking through a demo case is never interrupted: reset only after a quiet period. */
const DEMO_IDLE_MS = 30 * MINUTE_MS;

/** Seed cases a visitor can walk through: the demo resets once any has moved on. */
const WALKTHROUGH_IDS: ReadonlySet<string> = new Set([
  "case-l-wallet",
  "case-f-watch",
  "case-l-phone",
]);

/** Each walkthrough case with the status it starts in, taken from the seed data itself. */
const DEMO_START: readonly (readonly [string, CaseStatus])[] = SEED_REPORTS.filter((s) =>
  WALKTHROUGH_IDS.has(s.id),
).map((s) => [s.id, s.status] as const);

/**
 * A seeded verification is used once anyone has answered it (even wrongly) or it was
 * decided: a rejected or half-tried wallet demo must not greet the next visitor.
 */
async function seededMatchesUsed(repo: Repository): Promise<boolean> {
  const open = SEED_PAIRS.filter((p) => p.status === "verifying");
  const matches = await Promise.all(open.map((p) => repo.getMatch(p.matchId)));
  return matches.some((m) => !m || m.status !== "verifying" || m.attemptsUsed > 0);
}

function lastActivity(report: Report): number {
  const last = report.timeline.at(-1)?.at ?? report.createdAt;
  return Date.parse(last);
}

/**
 * Seeded demo cases must stay usable for every visitor. They need restoring when
 * missing, when a visitor finished walking through one and left it idle for 30 minutes,
 * or when the seed data is more than two days old and idle.
 */
export async function demoNeedsReset(repo: Repository, now: number = Date.now()): Promise<boolean> {
  const reports = await Promise.all(DEMO_START.map(([id]) => repo.getReport(id)));
  if (!reports.every((r): r is Report => r !== null)) return true;
  const idle = reports.every((r) => now - lastActivity(r) > DEMO_IDLE_MS);
  if (!idle) return false;
  const used =
    DEMO_START.some(([, startStatus], i) => reports[i]?.status !== startStatus) ||
    (await seededMatchesUsed(repo));
  const oldest = Math.min(...reports.map((r) => Date.parse(r.createdAt)));
  return used || now - oldest > DEMO_MAX_AGE_MS;
}

/** Restore the demo: drop visitor links to seed cases, then write the seed data again. */
export async function restoreDemo(repo: Repository, now: number = Date.now()): Promise<void> {
  const matches = await repo.listMatches();
  const stale = matches.filter(
    (m) => !SEED_MATCH_IDS.has(m.id) && (SEED_IDS.has(m.lostId) || SEED_IDS.has(m.foundId)),
  );
  for (const m of stale) await repo.deleteMatch(m.id);
  for (const id of SEED_IDS) {
    for (const n of await repo.notificationsForReport(id)) {
      if (!SEED_NOTE_IDS.has(n.id)) await repo.deleteNotification(n.id);
    }
  }
  await seedRepository(repo, now);
}
