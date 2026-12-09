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
  | "reported"
  | "candidate-found"
  | "verifying"
  | "verified"
  | "handover-arranged"
  | "returned";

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
}

/** Client-safe view of a report: hidden details and contact are removed. */
export type PublicReport = Omit<Report, "hiddenDetails" | "contact" | "embedding">;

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

export type MatchStatus = "verifying" | "verified" | "rejected" | "handover-arranged" | "returned";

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
  attemptsUsed: number;
  maxAttempts: number;
  lastFeedback: string | null;
  handover: Handover | null;
  createdAt: string;
}

/** Client-safe match. Contacts are filled in only once verified. */
export interface PublicMatch extends Match {
  contacts: { owner: string; finder: string } | null;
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
  planner: "gemini" | "fallback";
  steps: TraceStep[];
  summary: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  reportId: string;
  message: string;
  createdAt: string;
  read: boolean;
}
