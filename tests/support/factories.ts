import type { PublicAttributes, PublicMatch, PublicReport, Report } from "@/lib/types";
import { toPublicReport } from "@/server/services/views";

/** Attributes of a green Samsung phone; override any field per test. */
export function makeAttributes(over: Partial<PublicAttributes> = {}): PublicAttributes {
  return {
    category: "phone",
    colours: ["green", "black"],
    brand: "Samsung",
    distinguishingMarks: ["cracked corner"],
    condition: "good",
    summary: "Samsung phone in a green cover",
    altText: "A phone",
    ...over,
  };
}

/** A complete lost report; override any field per test. */
export function makeReport(over: Partial<Report> = {}): Report {
  return {
    id: "r1",
    kind: "lost",
    title: "Samsung phone",
    description: "Samsung Galaxy in a green silicone cover",
    placeId: "gachibowli-stadium",
    occurredAt: "2026-12-01T10:00:00.000Z",
    createdAt: "2026-12-01T10:00:00.000Z",
    imageUrl: null,
    attributes: makeAttributes(),
    hiddenDetails: "",
    contact: "x",
    status: "reported",
    timeline: [],
    embedding: null,
    accessKeyHash: null,
    ...over,
  };
}

/** The client-safe view of a report built by makeReport. */
export function makePublicReport(over: Partial<Report> = {}): PublicReport {
  return toPublicReport(makeReport(over));
}

/** A match awaiting verification; override any field per test. */
export function makeMatch(over: Partial<PublicMatch> = {}): PublicMatch {
  return {
    id: "match-1",
    lostId: "case-l-1",
    foundId: "case-f-1",
    score: {
      total: 0.9,
      signals: { semantic: 1, attributes: 1, time: 1, location: 1 },
      reasons: [],
    },
    status: "verifying",
    questions: ["What is engraved on the back?"],
    attemptsUsed: 1,
    maxAttempts: 3,
    lastFeedback: null,
    handover: null,
    createdAt: "2026-12-09T05:00:00.000Z",
    ...over,
  };
}
