import type {
  AgentRun,
  ItemCategory,
  Match,
  CaseNotification,
  Report,
  ReportKind,
} from "@/lib/types";
import { isMatchable } from "@/lib/recovery";
import {
  BOARD_LIMIT,
  type Decision,
  type DecisionChange,
  type MatchChange,
  type ReportChange,
  type Repository,
  type StoredImage,
} from "./types";

const byNewest = <T extends { createdAt: string }>(a: T, b: T): number =>
  b.createdAt.localeCompare(a.createdAt);

/** Copies on the way in and out, so callers can never mutate stored state by reference. */
const copy = <T>(value: T): Promise<T> => Promise.resolve(structuredClone(value));

/**
 * In-memory store with the same semantics as Firestore (board limits, guarded updates).
 * Used by tests and for intentional demo runs without a database.
 */
export class MemoryRepository implements Repository {
  readonly backend = "memory" as const;
  private readonly reports = new Map<string, Report>();
  private readonly matches = new Map<string, Match>();
  private readonly runs = new Map<string, AgentRun>();
  private readonly notifications = new Map<string, CaseNotification>();
  private readonly images = new Map<string, StoredImage>();

  listReports(): Promise<Report[]> {
    return copy([...this.reports.values()].sort(byNewest).slice(0, BOARD_LIMIT));
  }
  openCandidates(kind: ReportKind, category: ItemCategory): Promise<Report[]> {
    const open = [...this.reports.values()].filter(
      (r) => r.kind === kind && r.attributes.category === category && isMatchable(r.status),
    );
    return copy(open);
  }
  getReport(id: string): Promise<Report | null> {
    return copy(this.reports.get(id) ?? null);
  }
  saveReport(report: Report): Promise<void> {
    this.reports.set(report.id, structuredClone(report));
    return Promise.resolve();
  }
  /** Synchronous read-check-write: atomic within one process, like a transaction. */
  updateReport(id: string, change: ReportChange): Promise<Report | null> {
    const current = this.reports.get(id);
    const next = current ? change(structuredClone(current)) : null;
    if (next) this.reports.set(id, structuredClone(next));
    return copy(next);
  }
  listMatches(): Promise<Match[]> {
    return copy([...this.matches.values()].sort(byNewest).slice(0, BOARD_LIMIT));
  }
  matchesForReport(reportId: string): Promise<Match[]> {
    const related = [...this.matches.values()].filter(
      (m) => m.lostId === reportId || m.foundId === reportId,
    );
    return copy(related.sort(byNewest));
  }
  getMatch(id: string): Promise<Match | null> {
    return copy(this.matches.get(id) ?? null);
  }
  saveMatch(match: Match): Promise<void> {
    this.matches.set(match.id, structuredClone(match));
    return Promise.resolve();
  }
  /** Synchronous read-check-write: atomic within one process, like a transaction. */
  updateMatch(id: string, change: MatchChange): Promise<Match | null> {
    const current = this.matches.get(id);
    const next = current ? change(structuredClone(current)) : null;
    if (next) this.matches.set(id, structuredClone(next));
    return copy(next);
  }
  /** Synchronous read-check-write over all three documents: atomic within one process. */
  decideMatch(id: string, change: DecisionChange): Promise<Decision | null> {
    const match = this.matches.get(id);
    const lost = match && this.reports.get(match.lostId);
    const found = match && this.reports.get(match.foundId);
    if (!match || !lost || !found) return Promise.resolve(null);
    const next = change(structuredClone({ match, lost, found }));
    if (next) {
      this.matches.set(id, structuredClone(next.match));
      this.reports.set(next.lost.id, structuredClone(next.lost));
      this.reports.set(next.found.id, structuredClone(next.found));
    }
    return copy(next);
  }
  deleteMatch(id: string): Promise<void> {
    this.matches.delete(id);
    return Promise.resolve();
  }
  saveRun(run: AgentRun): Promise<void> {
    this.runs.set(run.id, structuredClone(run));
    return Promise.resolve();
  }
  runsForReport(reportId: string): Promise<AgentRun[]> {
    const runs = [...this.runs.values()].filter((r) => r.reportId === reportId);
    return copy(runs.sort(byNewest));
  }
  addNotification(notification: CaseNotification): Promise<void> {
    this.notifications.set(notification.id, structuredClone(notification));
    return Promise.resolve();
  }
  notificationsForReport(reportId: string): Promise<CaseNotification[]> {
    const notes = [...this.notifications.values()].filter((n) => n.reportId === reportId);
    return copy(notes.sort(byNewest));
  }
  deleteNotification(id: string): Promise<void> {
    this.notifications.delete(id);
    return Promise.resolve();
  }
  saveImage(id: string, image: StoredImage): Promise<void> {
    this.images.set(id, image);
    return Promise.resolve();
  }
  getImage(id: string): Promise<StoredImage | null> {
    return Promise.resolve(this.images.get(id) ?? null);
  }
}
