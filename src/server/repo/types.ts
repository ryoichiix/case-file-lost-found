import type { AgentRun, Match, Notification, Report } from "@/lib/types";

/** Persistence boundary. Firestore in production, in-memory for tests and local runs. */
export interface Repository {
  readonly backend: "firestore" | "memory";
  listReports(): Promise<Report[]>;
  getReport(id: string): Promise<Report | null>;
  saveReport(report: Report): Promise<void>;
  listMatches(): Promise<Match[]>;
  getMatch(id: string): Promise<Match | null>;
  saveMatch(match: Match): Promise<void>;
  /**
   * Atomically use up one verification attempt. Returns the updated match, or null if
   * it is not awaiting verification or has no attempts left.
   */
  reserveAttempt(matchId: string): Promise<Match | null>;
  deleteMatch(id: string): Promise<void>;
  saveRun(run: AgentRun): Promise<void>;
  runsForReport(reportId: string): Promise<AgentRun[]>;
  addNotification(notification: Notification): Promise<void>;
  notificationsForReport(reportId: string): Promise<Notification[]>;
  deleteNotification(id: string): Promise<void>;
  saveImage(id: string, image: StoredImage): Promise<void>;
  getImage(id: string): Promise<StoredImage | null>;
}

export interface StoredImage {
  mimeType: string;
  base64: string;
}
