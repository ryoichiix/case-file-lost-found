import { describe, expect, it } from "vitest";
import { advance, canAdvance, suggestHandover } from "@/lib/recovery";
import type { Report } from "@/lib/types";

const report = { status: "reported", timeline: [] } as unknown as Report;

describe("recovery workflow", () => {
  it("only moves status forward", () => {
    expect(canAdvance("reported", "verifying")).toBe(true);
    expect(canAdvance("returned", "verifying")).toBe(false);
    const r = advance(report, "verifying", "note", "2026-12-09T00:00:00Z");
    expect(r.status).toBe("verifying");
    expect(r.timeline).toHaveLength(1);
    expect(advance(r, "reported", "back", "x")).toBe(r);
  });

  it("suggests a staffed daylight handover at the found location", () => {
    const h = suggestHandover({ placeId: "charminar" }, new Date("2026-12-09T03:00:00Z"));
    expect(h?.placeName).toBe("Charminar");
    expect(h?.spot).toMatch(/police/i);
    expect(h?.window).toMatch(/IST$/);
    expect(suggestHandover({ placeId: "nowhere" }, new Date())).toBeNull();
  });
});

describe("demo data", () => {
  it("is restored when used and idle, or stale, but never mid-walkthrough", async () => {
    const { MemoryRepository } = await import("@/server/repo/memory");
    const { demoNeedsReset, seedRepository } = await import("@/server/seed");
    const repo = new MemoryRepository();
    expect(await demoNeedsReset(repo)).toBe(true);
    const now = Date.now();
    await seedRepository(repo, now);
    expect(await demoNeedsReset(repo, now)).toBe(false);
    expect(await demoNeedsReset(repo, now + 3 * 86_400_000)).toBe(true);
    const phone = await repo.getReport("case-l-phone");
    if (!phone) throw new Error("seed missing");
    const used = advance(phone, "verifying", "visitor", new Date(now).toISOString());
    await repo.saveReport(used);
    expect(await demoNeedsReset(repo, now + 60_000)).toBe(false);
    expect(await demoNeedsReset(repo, now + 31 * 60_000)).toBe(true);
  });
});

describe("restoreDemo", () => {
  it("drops visitor links to seed cases and restores their state", async () => {
    const { MemoryRepository } = await import("@/server/repo/memory");
    const { restoreDemo, seedRepository } = await import("@/server/seed");
    const repo = new MemoryRepository();
    await seedRepository(repo);
    const wallet = await repo.getMatch("match-wallet");
    if (!wallet) throw new Error("seed missing");
    await repo.saveMatch({ ...wallet, id: "match-visitor", status: "returned" });
    await repo.addNotification({
      id: "note-visitor",
      reportId: "case-l-wallet",
      message: "x",
      createdAt: "2026-01-01T00:00:00Z",
      read: false,
    });
    await repo.saveMatch({ ...wallet, status: "returned" });
    await restoreDemo(repo);
    expect(await repo.getMatch("match-visitor")).toBeNull();
    expect((await repo.getMatch("match-wallet"))?.status).toBe("verifying");
    const notes = await repo.notificationsForReport("case-l-wallet");
    expect(notes.map((n) => n.id)).toEqual(["note-match-wallet"]);
  });
});
