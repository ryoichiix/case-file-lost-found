export type ReportKind = "lost" | "found";

export const ITEM_CATEGORIES = [
  "phone",
  "wallet",
  "bag",
  "keys",
  "headphones",
  "laptop",
  "watch",
  "jewellery",
  "id-card",
  "bottle",
  "umbrella",
  "clothing",
  "other",
] as const;
export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

/** Attributes anyone may see. Produced by the Intake Agent from photo + text. */
export interface PublicAttributes {
  category: ItemCategory;
  colours: string[];
  brand: string | null;
  distinguishingMarks: string[];
  condition: string;
  summary: string;
  altText: string;
}

export type CaseStatus =
  "reported" | "candidate-found" | "verifying" | "verified" | "handover-arranged" | "returned";

export interface CaseEvent {
  at: string;
  status: CaseStatus;
  note: string;
}

export interface Report {
  id: string;
  kind: ReportKind;
  title: string;
  description: string;
  placeId: string;
  occurredAt: string;
  createdAt: string;
  imageUrl: string | null;
  attributes: PublicAttributes;
  /** Finder-only secret details used for ownership questions. Never sent to clients. */
  hiddenDetails: string;
  /** Contact shown only after verification passes. Never sent to clients before that. */
  contact: string;
  status: CaseStatus;
  timeline: CaseEvent[];
  embedding: number[] | null;
  /** SHA-256 of the reporter's case key. Never sent to clients. */
  accessKeyHash: string | null;
  /** Id of the match whose claimant won this item; one physical item has one handover. */
  claimedBy?: string | null;
}

/** Client-safe view of a report: hidden details and contact are removed. */
export type PublicReport = Omit<
  Report,
  "hiddenDetails" | "contact" | "embedding" | "accessKeyHash"
>;

export interface SignalBreakdown {
  semantic: number;
  attributes: number;
  time: number;
  location: number;
}

export interface MatchScore {
  total: number;
  signals: SignalBreakdown;
  reasons: string[];
}

export type MatchStatus = "verifying" | "rejected" | "handover-arranged" | "returned";

export interface Handover {
  placeId: string;
  placeName: string;
  spot: string;
  window: string;
}

export interface Match {
  id: string;
  lostId: string;
  foundId: string;
  score: MatchScore;
  status: MatchStatus;
  questions: string[];
  /** Attempts admitted (reserved before grading). */
  attemptsUsed: number;
  /** Attempts whose grading has finished; rejection waits until every admitted one is graded. */
  attemptsGraded?: number;
  maxAttempts: number;
  lastFeedback: string | null;
  handover: Handover | null;
  createdAt: string;
  /** SHA-256 of the verified claimant's key. Never sent to clients. */
  claimKeyHash: string | null;
}

/** Client-safe match: the claim key hash is removed. */
export type PublicMatch = Omit<Match, "claimKeyHash">;

/** Contact details, released only to the claimant who just passed verification. */
export interface Contacts {
  owner: string;
  finder: string;
}

export interface TraceStep {
  step: number;
  tool: string;
  input: string;
  output: string;
  at: string;
}

export interface AgentRun {
  id: string;
  reportId: string;
  /** "demo" marks illustrative history written by the seed data. */
  planner: "gemini" | "fallback" | "demo";
  steps: TraceStep[];
  summary: string;
  createdAt: string;
}

export interface CaseNotification {
  id: string;
  reportId: string;
  message: string;
  createdAt: string;
  read: boolean;
}

/** One potential match as shown on a case file (secrets removed). */
export interface CaseMatchView {
  match: PublicMatch;
  counterpart: PublicReport;
  demoHint: string | null;
}

/** Everything the case-file page shows for one report. */
export interface CaseView {
  report: PublicReport;
  matches: CaseMatchView[];
  runs: AgentRun[];
  notifications: CaseNotification[];
}

/** Data for the case board: reports plus the evidence strings between them. */
export interface BoardView {
  reports: PublicReport[];
  links: { lostId: string; foundId: string; score: number; status: MatchStatus }[];
}
