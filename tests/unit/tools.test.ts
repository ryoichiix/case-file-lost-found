import { describe, expect, it, vi } from "vitest";
import { MemoryRepository } from "@/server/repo/memory";
import { makeAttributes, makeReport } from "../support/factories";

const repo = new MemoryRepository();

vi.mock("@/server/gemini/embed", () => ({
  /** Simulates a slow embedding call during which another request verifies the case. */
  embedTexts: async (texts: readonly string[]) => {
    const report = await repo.getReport("found-1");
    if (report) await repo.saveReport({ ...report, status: "verifying" });
    return texts.map(() => [1, 0, 0]);
  },
}));

const { searchCandidates } = await import("@/server/agents/tools");

describe("candidate search", () => {
  it("stores embeddings without overwriting a concurrent status change", async () => {
    await repo.saveReport(
      makeReport({ id: "found-1", kind: "found", attributes: makeAttributes() }),
    );
    const ctx = { repo, subject: makeReport(), candidates: [], opened: [], now: () => new Date() };
    await searchCandidates(ctx);
    const stored = await repo.getReport("found-1");
    expect(stored?.status).toBe("verifying");
    expect(stored?.embedding).toEqual([1, 0, 0]);
  });
});
