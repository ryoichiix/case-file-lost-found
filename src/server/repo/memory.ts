import type { AgentRun, ItemCategory, Match, Notification, Report, ReportKind } from "@/lib/types";
import { BOARD_LIMIT, type MatchChange, type Repository, type StoredImage } from "./types";

const byNewest = <T extends { createdAt: string }>(a: T, b: T) =>
  b.createdAt.localeCompare(a.createdAt);

/** In-memory store with the same semantics (limits, guarded updates) as Firestore. */
export class MemoryRepository implements Repository {
  readonly backend = "memory" as const;
  private readonly reports = new Map<string, Report>();
  private readonly matches = new Map<string, Match>();
  private readonly runs = new Map<string, AgentRun>();
  private readonly notifications = new Map<string, Notification>();
  private readonly images = new Map<string, StoredImage>();

  async listReports(): Promise<Report[]> {
    return [...this.reports.values()].sort(byNewest).slice(0, BOARD_LIMIT);
  }
  async openCandidates(kind: ReportKind, category: ItemCategory): Promise<Report[]> {
    return [...this.reports.values()].filter(
      (r) => r.kind === kind && r.attributes.category === category && r.status !== "returned",
    );
  }
  async getReport(id: string): Promise<Report | null> {
    return structuredClone(this.reports.get(id) ?? null);
  }
  async saveReport(report: Report): Promise<void> {
    this.reports.set(report.id, structuredClone(report));
  }
  async listMatches(): Promise<Match[]> {
    return [...this.matches.values()].sort(byNewest).slice(0, BOARD_LIMIT);
  }
  async matchesForReport(reportId: string): Promise<Match[]> {
    return [...this.matches.values()]
      .filter((m) => m.lostId === reportId || m.foundId === reportId)
      .sort(byNewest);
  }
  async getMatch(id: string): Promise<Match | null> {
    return structuredClone(this.matches.get(id) ?? null);
  }
  async saveMatch(match: Match): Promise<void> {
    this.matches.set(match.id, structuredClone(match));
  }
  async updateMatch(id: string, change: MatchChange): Promise<Match | null> {
    const current = this.matches.get(id);
    if (!current) return null;
    const next = change(structuredClone(current));
    if (!next) return null;
    this.matches.set(id, structuredClone(next));
    return next;
  }
  async deleteMatch(id: string): Promise<void> {
    this.matches.delete(id);
  }
  async saveRun(run: AgentRun): Promise<void> {
    this.runs.set(run.id, structuredClone(run));
  }
  async runsForReport(reportId: string): Promise<AgentRun[]> {
    return [...this.runs.values()].filter((r) => r.reportId === reportId).sort(byNewest);
  }
  async addNotification(notification: Notification): Promise<void> {
    this.notifications.set(notification.id, structuredClone(notification));
  }
  async notificationsForReport(reportId: string): Promise<Notification[]> {
    return [...this.notifications.values()].filter((n) => n.reportId === reportId).sort(byNewest);
  }
  async deleteNotification(id: string): Promise<void> {
    this.notifications.delete(id);
  }
  async saveImage(id: string, image: StoredImage): Promise<void> {
    this.images.set(id, image);
  }
  async getImage(id: string): Promise<StoredImage | null> {
    return this.images.get(id) ?? null;
  }
}
