import type { AgentRun, Match, Notification, Report } from "@/lib/types";
import type { Repository, StoredImage } from "./types";

const byNewest = <T extends { createdAt: string }>(a: T, b: T) =>
  b.createdAt.localeCompare(a.createdAt);

export class MemoryRepository implements Repository {
  readonly backend = "memory" as const;
  private readonly reports = new Map<string, Report>();
  private readonly matches = new Map<string, Match>();
  private readonly runs = new Map<string, AgentRun>();
  private readonly notifications = new Map<string, Notification>();
  private readonly images = new Map<string, StoredImage>();

  async listReports(): Promise<Report[]> {
    return [...this.reports.values()].sort(byNewest);
  }
  async getReport(id: string): Promise<Report | null> {
    return this.reports.get(id) ?? null;
  }
  async saveReport(report: Report): Promise<void> {
    this.reports.set(report.id, structuredClone(report));
  }
  async listMatches(): Promise<Match[]> {
    return [...this.matches.values()].sort(byNewest);
  }
  async getMatch(id: string): Promise<Match | null> {
    return this.matches.get(id) ?? null;
  }
  async saveMatch(match: Match): Promise<void> {
    this.matches.set(match.id, structuredClone(match));
  }
  async reserveAttempt(matchId: string): Promise<Match | null> {
    const m = this.matches.get(matchId);
    if (!m || m.status !== "verifying" || m.attemptsUsed >= m.maxAttempts) return null;
    m.attemptsUsed++;
    return structuredClone(m);
  }
  async deleteMatch(id: string): Promise<void> {
    this.matches.delete(id);
  }
  async deleteNotification(id: string): Promise<void> {
    this.notifications.delete(id);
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
  async saveImage(id: string, image: StoredImage): Promise<void> {
    this.images.set(id, image);
  }
  async getImage(id: string): Promise<StoredImage | null> {
    return this.images.get(id) ?? null;
  }
}
