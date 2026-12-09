import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
  "@/server/gemini/client",
  async () => (await import("../support/fakeGemini")).geminiClientMock,
);

import { getRepository } from "@/server/repo";
import { fake } from "../support/fakeGemini";
import { answer, body, caseJson, confirm, FAIL, PASS, resetWorld, RIGHT } from "../support/routes";

beforeEach(resetWorld);

const WRONG = ["cash", "a ticket"];

/** A second lost report competing for the seeded found wallet. */
async function addCompetingClaim(): Promise<void> {
  const repo = await getRepository();
  const lost = await repo.getReport("case-l-wallet");
  const match = await repo.getMatch("match-wallet");
  if (!lost || !match) throw new Error("seed missing");
  await repo.saveReport({ ...lost, id: "case-l-wallet2" });
  await repo.saveMatch({ ...match, id: "match-wallet2", lostId: "case-l-wallet2" });
}

function deferredGrades(): ((v: unknown) => void)[] {
  const resolvers: ((v: unknown) => void)[] = [];
  fake.generateContent.mockImplementation(() => new Promise((r) => resolvers.push(r)));
  return resolvers;
}

describe("one physical item, one handover", () => {
  it("lets only the first verified claim arrange a handover or see contacts", async () => {
    await addCompetingClaim();
    fake.generateContent.mockResolvedValue(PASS);
    const first = await body(answer("match-wallet", RIGHT));
    const second = await body(answer("match-wallet2", RIGHT));
    expect(first.match).toMatchObject({ status: "handover-arranged" });
    expect(second.match).not.toMatchObject({ status: "handover-arranged" });
    expect(second.contacts).toBeNull();
    expect(second.claimKey).toBeNull();
  });
});

describe("return confirmation after a partial write", () => {
  it("completes on retry with both timelines returned and one closure notice each", async () => {
    fake.generateContent.mockResolvedValueOnce(PASS);
    const claimKey = String((await body(answer("match-wallet", RIGHT))).claimKey);
    const repo = await getRepository();
    vi.spyOn(repo, "updateReport").mockRejectedValueOnce(new Error("write failed"));
    await expect(confirm("match-wallet", [claimKey])).rejects.toThrow("write failed");
    expect((await confirm("match-wallet", [claimKey])).status).toBe(200);
    await confirm("match-wallet", [claimKey]);
    for (const id of ["case-l-wallet", "case-f-wallet"]) {
      const view = await caseJson(id);
      expect(view.report.status).toBe("returned");
      const closures = view.notifications.filter((n) => n.message.startsWith("Case closed"));
      expect(closures).toHaveLength(1);
    }
  });
});

describe("final attempts under concurrency", () => {
  it("a passing answer still wins when a failing one finishes first", async () => {
    fake.generateContent.mockResolvedValueOnce(FAIL);
    await answer("match-wallet", WRONG);
    const resolvers = deferredGrades();
    const pending = [answer("match-wallet", RIGHT), answer("match-wallet", WRONG)] as const;
    await vi.waitFor(() => {
      expect(resolvers).toHaveLength(2);
    });
    resolvers[1]?.(FAIL);
    await new Promise((r) => setTimeout(r, 5));
    resolvers[0]?.(PASS);
    await Promise.all(pending);
    expect((await caseJson("case-l-wallet")).matches[0]?.match.status).toBe("handover-arranged");
  });

  it("ends rejected when every admitted answer fails", async () => {
    fake.generateContent.mockResolvedValueOnce(FAIL);
    await answer("match-wallet", WRONG);
    const resolvers = deferredGrades();
    const pending = [answer("match-wallet", WRONG), answer("match-wallet", WRONG)] as const;
    await vi.waitFor(() => {
      expect(resolvers).toHaveLength(2);
    });
    resolvers[1]?.(FAIL);
    await new Promise((r) => setTimeout(r, 5));
    resolvers[0]?.(FAIL);
    await Promise.all(pending);
    expect((await caseJson("case-l-wallet")).matches[0]?.match.status).toBe("rejected");
  });
});
