import { describe, expect, it } from "vitest";
import { advance, canAdvance, reopen, suggestHandover } from "@/lib/recovery";
import { demoNeedsReset, restoreDemo } from "@/server/demo/reset";
import { seedRepository } from "@/server/demo/seed";
import { MemoryRepository } from "@/server/repo/memory";
import { makeReport } from "../support/factories";

const report = makeReport();

describe("recovery workflow", () => {
  it("only moves status forward", () => {
    expect(canAdvance("reported", "verifying")).toBe(true);
    expect(canAdvance("returned", "verifying")).toBe(false);
    const r = advance(report, "verifying", "note", "2026-12-09T00:00:00Z");
    expect(r.status).toBe("verifying");
    expect(r.timeline).toHaveLength(1);
    expect(advance(r, "reported", "back", "x")).toBe(r);
  });

  it("reopens only cases that were still being verified", () => {
    const verifying = advance(report, "verifying", "v", "t1");
    const reopened = reopen(verifying, "Claim rejected", "t2");
    expect(reopened.status).toBe("reported");
    expect(reopened.timeline.at(-1)).toMatchObject({ status: "reported", note: "Claim rejected" });
    const handedOver = advance(report, "handover-arranged", "h", "t1");
    expect(reopen(handedOver, "x", "t2")).toBe(handedOver);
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

describe("demo reset after a failed or partial claim", () => {
  it("restores the wallet demo once a visitor has answered it, even wrongly", async () => {
    const repo = new MemoryRepository();
    const now = Date.now();
    await seedRepository(repo, now);
    const wallet = await repo.getMatch("match-wallet");
    if (!wallet) throw new Error("seed missing");
    await repo.saveMatch({ ...wallet, status: "rejected", attemptsUsed: 3 });
    expect(await demoNeedsReset(repo, now + 31 * 60_000)).toBe(true);
    await repo.saveMatch({ ...wallet, attemptsUsed: 1 });
    expect(await demoNeedsReset(repo, now + 31 * 60_000)).toBe(true);
  });
});

describe("restoreDemo", () => {
  it("drops visitor links to seed cases and restores their state", async () => {
    const repo = new MemoryRepository();
    await seedRepository(repo);
    const wallet = await repo.getMatch("match-wallet");
    if (!wallet) throw new Error("seed missing");
    await repo.saveMatch({ ...wallet, id: "match-visitor", status: "returned" });
    await repo.addNotification({
      id: "note-match-wallet-verified-case-l-wallet",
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
    expect(notes.map((n) => n.id)).toEqual(["seed-note-match-wallet"]);
  });
});
