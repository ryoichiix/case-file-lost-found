import type { AgentRun, Match, Notification, PublicReport } from "@/lib/types";
import type { Repository } from "@/server/repo/types";
import { DEMO_HINTS } from "@/server/seed";
import { toPublicReport } from "./views";

export interface CaseMatchView {
  match: Match;
  counterpart: PublicReport;
  demoHint: string | null;
}

export interface CaseView {
  report: PublicReport;
  matches: CaseMatchView[];
  runs: AgentRun[];
  notifications: Notification[];
}

/** Everything the case-file page needs, with all secrets removed. */
export async function getCaseView(repo: Repository, id: string): Promise<CaseView | null> {
  const report = await repo.getReport(id);
  if (!report) return null;
  const all = await repo.listMatches();
  const related = all.filter((m) => m.lostId === id || m.foundId === id);
  const matches: CaseMatchView[] = [];
  for (const m of related) {
    const otherId = m.lostId === id ? m.foundId : m.lostId;
    const other = await repo.getReport(otherId);
    if (!other) continue;
    matches.push({
      match: m,
      counterpart: toPublicReport(other),
      demoHint: DEMO_HINTS[m.id] ?? null,
    });
  }
  return {
    report: toPublicReport(report),
    matches,
    runs: await repo.runsForReport(id),
    notifications: await repo.notificationsForReport(id),
  };
}

export interface BoardView {
  reports: PublicReport[];
  links: { lostId: string; foundId: string; score: number; status: Match["status"] }[];
}

/** Data for the case board: all open reports plus the evidence strings between them. */
export async function getBoardView(repo: Repository): Promise<BoardView> {
  const [reports, matches] = await Promise.all([repo.listReports(), repo.listMatches()]);
  return {
    reports: reports.map(toPublicReport),
    links: matches
      .filter((m) => m.status !== "rejected")
      .map((m) => ({
        lostId: m.lostId,
        foundId: m.foundId,
        score: m.score.total,
        status: m.status,
      })),
  };
}
