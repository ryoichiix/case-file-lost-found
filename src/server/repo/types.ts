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
  saveRun(run: AgentRun): Promise<void>;
  runsForReport(reportId: string): Promise<AgentRun[]>;
  addNotification(notification: Notification): Promise<void>;
  notificationsForReport(reportId: string): Promise<Notification[]>;
  saveImage(id: string, image: StoredImage): Promise<void>;
  getImage(id: string): Promise<StoredImage | null>;
}

export interface StoredImage {
  mimeType: string;
  base64: string;
}
