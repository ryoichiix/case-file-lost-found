import { percent } from "@/lib/format";
import { isMatchable } from "@/lib/recovery";
import type { MatchScore, Report, ReportKind, SignalBreakdown } from "@/lib/types";
import {
  attributeSimilarity,
  cosineSimilarity,
  distanceKm,
  lexicalSimilarity,
  locationProximity,
  timePlausibility,
} from "./signals";

/** Signal weights. They sum to 1 so the total is a probability-like score in [0, 1]. */
export const WEIGHTS: Readonly<SignalBreakdown> = {
  semantic: 0.35,
  attributes: 0.3,
  time: 0.15,
  location: 0.2,
};

/** Minimum total score before the agent opens a verification for a candidate. */
export const MATCH_THRESHOLD = 0.6;

type Scorable = Pick<
  Report,
  "attributes" | "description" | "title" | "occurredAt" | "placeId" | "embedding"
>;

/** One text describing a report for embedding and lexical comparison. */
export function describeForMatching(
  r: Pick<Report, "attributes" | "title" | "description">,
): string {
  const a = r.attributes;
  return [
    r.title,
    a.category,
    a.colours.join(" "),
    a.brand ?? "",
    a.distinguishingMarks.join(" "),
    a.summary,
    r.description,
  ].join(" ");
}

function semanticSignal(lost: Scorable, found: Scorable): number {
  if (lost.embedding && found.embedding) {
    return cosineSimilarity(lost.embedding, found.embedding);
  }
  return Math.min(
    1,
    lexicalSimilarity(describeForMatching(lost), describeForMatching(found)) * 2.5,
  );
}

function explain(signals: SignalBreakdown, lost: Scorable, found: Scorable): string[] {
  const reasons: string[] = [];
  if (signals.attributes > 0) {
    reasons.push(`Same category (${lost.attributes.category}).`);
  } else {
    reasons.push(
      `Different categories (${lost.attributes.category} vs ${found.attributes.category}).`,
    );
  }
  const shared = lost.attributes.colours.filter((c) =>
    found.attributes.colours.some((f) => f.toLowerCase() === c.toLowerCase()),
  );
  if (shared.length > 0) reasons.push(`Shared colour: ${shared.join(", ")}.`);
  const km = distanceKm(lost.placeId, found.placeId);
  if (km !== null) reasons.push(`Locations are ${km.toFixed(1)} km apart.`);
  if (signals.time === 0) reasons.push("Found before it was reported lost.");
  else reasons.push(`Timing plausibility ${percent(signals.time)}.`);
  return reasons;
}

/** Combine all four signals into one explainable score. Pure and deterministic. */
export function scoreMatch(lost: Scorable, found: Scorable): MatchScore {
  const signals: SignalBreakdown = {
    semantic: semanticSignal(lost, found),
    attributes: attributeSimilarity(lost.attributes, found.attributes),
    time: timePlausibility(lost.occurredAt, found.occurredAt),
    location: locationProximity(lost.placeId, found.placeId),
  };
  let total =
    signals.semantic * WEIGHTS.semantic +
    signals.attributes * WEIGHTS.attributes +
    signals.time * WEIGHTS.time +
    signals.location * WEIGHTS.location;
  // A different category or an impossible timeline caps the score: never a confident match.
  if (signals.attributes === 0 || signals.time === 0) total = Math.min(total, 0.3);
  const round = (n: number): number => Math.round(n * 1000) / 1000;
  return {
    total: round(total),
    signals: {
      semantic: round(signals.semantic),
      attributes: round(signals.attributes),
      time: round(signals.time),
      location: round(signals.location),
    },
    reasons: explain(signals, lost, found),
  };
}

/** The other side of a report: lost items match found ones and vice versa. */
export function oppositeKind(kind: ReportKind): ReportKind {
  return kind === "lost" ? "found" : "lost";
}

/** Order two reports as [lost, found] whichever one the subject is. */
export function orientPair<T extends { kind: ReportKind }>(subject: T, other: T): [T, T] {
  return subject.kind === "lost" ? [subject, other] : [other, subject];
}

export interface RankedCandidate {
  id: string;
  score: MatchScore;
}

/** Rank opposite-kind reports for one report, best first. */
export function rankCandidates(
  subject: Report,
  pool: readonly Report[],
  limit = 3,
): RankedCandidate[] {
  return pool
    .filter((r) => r.kind !== subject.kind && r.id !== subject.id && isMatchable(r.status))
    .map((r) => {
      const [lost, found] = orientPair(subject, r);
      return { id: r.id, score: scoreMatch(lost, found) };
    })
    .sort((a, b) => b.score.total - a.score.total)
    .slice(0, limit);
}
