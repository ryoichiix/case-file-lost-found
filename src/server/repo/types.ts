import type {
  AgentRun,
  ItemCategory,
  Match,
  CaseNotification,
  Report,
  ReportKind,
} from "@/lib/types";

/** How many of the newest reports or matches the case board lists. */
export const BOARD_LIMIT = 200;

/**
 * A guarded change to one match. Return the new match to commit it, or null to leave
 * the stored match untouched (for example, because another request already decided it).
 */
export type MatchChange = (current: Match) => Match | null;

/** A match together with the two reports it links. */
export interface Decision {
  match: Match;
  lost: Report;
  found: Report;
}

/** A guarded change to a match and both its reports; null leaves all three untouched. */
export type DecisionChange = (current: Decision) => Decision | null;

/** A guarded change to one report; null leaves it untouched. */
export type ReportChange = (current: Report) => Report | null;

/** Persistence boundary. Firestore in production, in-memory for tests and local demos. */
export interface Repository {
  readonly backend: "firestore" | "memory";
  /** Newest reports for the case board (at most BOARD_LIMIT). */
  listReports(): Promise<Report[]>;
  /**
   * Every still-matchable report (reported, candidate found or verifying) of one kind and
   * category, however old. Matching uses this, so an
   * old open case is never pushed out by newer, unrelated reports.
   */
  openCandidates(kind: ReportKind, category: ItemCategory): Promise<Report[]>;
  getReport(id: string): Promise<Report | null>;
  saveReport(report: Report): Promise<void>;
  /** Apply a guarded change atomically (a transaction). Returns the committed report or null. */
  updateReport(id: string, change: ReportChange): Promise<Report | null>;
  /** Newest matches for the case board (at most BOARD_LIMIT). */
  listMatches(): Promise<Match[]>;
  /** Every match that involves one report. */
  matchesForReport(reportId: string): Promise<Match[]>;
  getMatch(id: string): Promise<Match | null>;
  saveMatch(match: Match): Promise<void>;
  /** Apply a guarded change atomically (a transaction). Returns the committed match or null. */
  updateMatch(id: string, change: MatchChange): Promise<Match | null>;
  /**
   * Read a match and both its reports, then commit the change to all three in ONE
   * transaction: a verification decision and the item reservations succeed or fail together.
   */
  decideMatch(id: string, change: DecisionChange): Promise<Decision | null>;
  deleteMatch(id: string): Promise<void>;
  saveRun(run: AgentRun): Promise<void>;
  runsForReport(reportId: string): Promise<AgentRun[]>;
  addNotification(notification: CaseNotification): Promise<void>;
  notificationsForReport(reportId: string): Promise<CaseNotification[]>;
  deleteNotification(id: string): Promise<void>;
  saveImage(id: string, image: StoredImage): Promise<void>;
  getImage(id: string): Promise<StoredImage | null>;
}

export interface StoredImage {
  mimeType: string;
  base64: string;
}
