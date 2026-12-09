import { describe, expect, it } from "vitest";
import {
  MATCH_THRESHOLD,
  WEIGHTS,
  oppositeKind,
  orientPair,
  rankCandidates,
  scoreMatch,
} from "@/lib/matching/score";
import {
  attributeSimilarity,
  cosineSimilarity,
  lexicalSimilarity,
  locationProximity,
  timePlausibility,
} from "@/lib/matching/signals";
import { haversineKm } from "@/lib/geo";
import type { ReportKind } from "@/lib/types";
import type { ToolContext } from "@/server/agents/tools";
import { makeAttributes, makeReport } from "../support/factories";

describe("signals", () => {
  it("cosine similarity handles identical, orthogonal and degenerate vectors", () => {
    expect(cosineSimilarity([1, 2, 3], [1, 2, 3])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBe(0);
    expect(cosineSimilarity([], [])).toBe(0);
    expect(cosineSimilarity([1, 2], [1])).toBe(0);
    expect(cosineSimilarity([0, 0], [1, 1])).toBe(0);
  });

  it("lexical similarity is a Jaccard overlap of content words", () => {
    expect(lexicalSimilarity("black leather wallet", "black leather wallet")).toBe(1);
    expect(lexicalSimilarity("red umbrella", "silver watch")).toBe(0);
    expect(lexicalSimilarity("", "anything")).toBe(0);
  });

  it("attribute similarity is zero for different categories", () => {
    expect(attributeSimilarity(makeAttributes(), makeAttributes({ category: "wallet" }))).toBe(0);
    expect(attributeSimilarity(makeAttributes(), makeAttributes())).toBeGreaterThan(0.9);
  });

  it("time plausibility rewards a short gap and rejects found-before-lost", () => {
    const lost = "2026-12-01T10:00:00.000Z";
    expect(timePlausibility(lost, "2026-12-01T12:00:00.000Z")).toBeGreaterThan(0.99);
    expect(timePlausibility(lost, "2026-12-08T10:00:00.000Z")).toBeCloseTo(0.5, 1);
    expect(timePlausibility(lost, "2026-11-30T10:00:00.000Z")).toBe(0);
    expect(timePlausibility(lost, "2026-12-01T09:00:00.000Z")).toBe(0.8);
    expect(timePlausibility(lost, "not a date")).toBe(0);
  });

  it("location proximity decays with distance and handles unknown places", () => {
    expect(locationProximity("charminar", "charminar")).toBe(1);
    expect(locationProximity("rgia-airport", "kondapur-library")).toBe(0);
    expect(locationProximity("charminar", "nowhere")).toBe(0);
  });

  it("haversine distance is roughly right", () => {
    const km = haversineKm({ lat: 17.3616, lng: 78.4747 }, { lat: 17.4344, lng: 78.5013 });
    expect(km).toBeGreaterThan(8);
    expect(km).toBeLessThan(9);
  });
});

describe("scoreMatch", () => {
  it("weights sum to one", () => {
    const sum = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1);
  });

  it("scores a true pair above the threshold with a full breakdown", () => {
    const lost = makeReport({});
    const found = makeReport({ id: "f1", kind: "found", occurredAt: "2026-12-01T14:00:00.000Z" });
    const score = scoreMatch(lost, found);
    expect(score.total).toBeGreaterThanOrEqual(MATCH_THRESHOLD);
    expect(score.reasons.join(" ")).toContain("Same category");
    expect(Object.keys(score.signals)).toEqual(["semantic", "attributes", "time", "location"]);
  });

  it("uses embeddings when both sides have them", () => {
    const lost = makeReport({ embedding: [1, 0, 0] });
    const found = makeReport({ id: "f1", kind: "found", embedding: [0, 1, 0] });
    expect(scoreMatch(lost, found).signals.semantic).toBe(0);
  });

  it("caps the score when categories differ or the timeline is impossible", () => {
    const lost = makeReport({});
    const wrongCategory = makeReport({
      id: "f1",
      kind: "found",
      attributes: makeAttributes({ category: "wallet" }),
    });
    const tooEarly = makeReport({
      id: "f2",
      kind: "found",
      occurredAt: "2026-11-20T10:00:00.000Z",
    });
    expect(scoreMatch(lost, wrongCategory).total).toBeLessThanOrEqual(0.3);
    expect(scoreMatch(lost, tooEarly).total).toBeLessThanOrEqual(0.3);
    expect(scoreMatch(lost, tooEarly).reasons).toContain("Found before it was reported lost.");
  });
});

describe("rankCandidates", () => {
  it("ranks only open reports of the opposite kind, best first", () => {
    const subject = makeReport({ id: "lost-1" });
    const good = makeReport({
      id: "found-good",
      kind: "found",
      occurredAt: "2026-12-01T11:00:00.000Z",
    });
    const far = makeReport({
      id: "found-far",
      kind: "found",
      placeId: "rgia-airport",
      occurredAt: "2026-12-01T11:00:00.000Z",
    });
    const sameKind = makeReport({ id: "lost-2" });
    const closed = makeReport({ id: "found-closed", kind: "found", status: "returned" });
    const handedOver = makeReport({
      id: "found-settled",
      kind: "found",
      status: "handover-arranged",
    });
    const ranked = rankCandidates(subject, [far, good, sameKind, closed, handedOver, subject]);
    expect(ranked.map((r) => r.id)).toEqual(["found-good", "found-far"]);
  });

  it("respects the limit", () => {
    const subject = makeReport({ id: "lost-1" });
    const pool = ["a", "b", "c", "d"].map((id) => makeReport({ id, kind: "found" }));
    expect(rankCandidates(subject, pool, 2)).toHaveLength(2);
  });
});

describe("old open cases stay searchable", () => {
  it("matches an older open case after 200 newer unrelated reports", async () => {
    const { MemoryRepository } = await import("@/server/repo/memory");
    const { searchCandidates } = await import("@/server/agents/tools");
    const repo = new MemoryRepository();
    const old = makeReport({
      id: "found-old-phone",
      kind: "found",
      createdAt: "2026-11-30T09:00:00.000Z",
      occurredAt: "2026-12-01T11:00:00.000Z",
    });
    await repo.saveReport(old);
    for (let i = 0; i < 200; i++) {
      await repo.saveReport(
        makeReport({
          id: `found-bottle-${i}`,
          kind: "found",
          title: "Water bottle",
          createdAt: new Date(Date.parse("2026-12-05T00:00:00Z") + i * 60_000).toISOString(),
          attributes: makeAttributes({ category: "bottle", brand: null }),
        }),
      );
    }
    expect((await repo.listReports()).some((r) => r.id === old.id)).toBe(false);
    const ctx: ToolContext = {
      repo,
      subject: makeReport({ id: "lost-phone" }),
      candidates: [],
      opened: [],
      now: () => new Date(),
    };
    await searchCandidates(ctx);
    expect(ctx.candidates[0]?.id).toBe("found-old-phone");
  });
});

describe("pair orientation", () => {
  it("always yields [lost, found] and the opposite kind", () => {
    const lost: { kind: ReportKind; id: string } = { kind: "lost", id: "l" };
    const found: { kind: ReportKind; id: string } = { kind: "found", id: "f" };
    expect(orientPair(lost, found)).toEqual([lost, found]);
    expect(orientPair(found, lost)).toEqual([lost, found]);
    expect(oppositeKind("lost")).toBe("found");
    expect(oppositeKind("found")).toBe("lost");
  });
});
