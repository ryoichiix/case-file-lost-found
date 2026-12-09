import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
  "@/server/gemini/client",
  async () => (await import("../support/fakeGemini")).geminiClientMock,
);

import { POST as postRecover } from "@/app/api/matches/[id]/recover/route";
import { getRepository } from "@/server/repo";
import { fake } from "../support/fakeGemini";
import {
  answer,
  body,
  caseJson,
  FAIL,
  newKey,
  params,
  PASS,
  resetWorld,
  RIGHT,
} from "../support/routes";

beforeEach(resetWorld);

const WRONG = ["cash", "a ticket"];

function recover(matchId: string, claimKey: string): Promise<Response> {
  return postRecover(
    new Request("http://t", { method: "POST", body: JSON.stringify({ claimKey }) }),
    params(matchId),
  );
}

function verifiedNotes(view: Awaited<ReturnType<typeof caseJson>>) {
  return view.notifications.filter((n) => n.message.startsWith("Ownership verified"));
}

describe("one atomic winning decision", () => {
  it("keeps exactly one winner and its reservations when duplicate passing answers race", async () => {
    const resolvers: ((v: unknown) => void)[] = [];
    fake.generateContent.mockImplementation(() => new Promise((r) => resolvers.push(r)));
    const pending = [answer("match-wallet", RIGHT), answer("match-wallet", RIGHT)] as const;
    await vi.waitFor(() => {
      expect(resolvers).toHaveLength(2);
    });
    for (const resolve of resolvers) resolve(PASS);
    const results = await Promise.all([body(pending[0]), body(pending[1])]);
    expect(results.filter((r) => r.claimKey !== null)).toHaveLength(1);
    const repo = await getRepository();
    for (const id of ["case-l-wallet", "case-f-wallet"]) {
      expect((await repo.getReport(id))?.claimedBy).toBe("match-wallet");
    }
  });
});

describe("recovering a successful verification", () => {
  it("survives a failure after the decision commits and before the response arrives", async () => {
    const repo = await getRepository();
    vi.spyOn(repo, "addNotification").mockRejectedValueOnce(new Error("connection reset"));
    fake.generateContent.mockResolvedValueOnce(PASS);
    const claimKey = newKey();
    await expect(answer("match-wallet", RIGHT, claimKey)).rejects.toThrow("connection reset");
    expect((await recover("match-wallet", newKey())).status).toBe(403);
    const recovered = await body(recover("match-wallet", claimKey));
    expect(recovered.match).toMatchObject({ status: "handover-arranged" });
    expect(recovered.contacts).toMatchObject({ finder: expect.stringContaining("volunteer") });
    await recover("match-wallet", claimKey);
    for (const id of ["case-l-wallet", "case-f-wallet"]) {
      const view = await caseJson(id);
      expect(view.report.status).toBe("handover-arranged");
      expect(verifiedNotes(view)).toHaveLength(1);
      expect(JSON.stringify(view)).not.toContain("volunteer desk");
    }
  });
});

describe("matches stored before graded attempts were tracked", () => {
  it("counts earlier attempts as graded, so the last attempt can still reject", async () => {
    const repo = await getRepository();
    const wallet = await repo.getMatch("match-wallet");
    if (!wallet) throw new Error("seed missing");
    // Older stored matches have no attemptsGraded field at all.
    await repo.saveMatch({ ...wallet, attemptsUsed: 2, attemptsGraded: undefined });
    fake.generateContent.mockResolvedValue(FAIL);
    const last = await body(answer("match-wallet", WRONG));
    expect(last.match).toMatchObject({ status: "rejected", attemptsUsed: 3 });
  });

  it("still waits for every admitted answer on a new match with concurrent grades", async () => {
    const resolvers: ((v: unknown) => void)[] = [];
    fake.generateContent.mockImplementation(() => new Promise((r) => resolvers.push(r)));
    const pending = [
      answer("match-wallet", WRONG),
      answer("match-wallet", WRONG),
      answer("match-wallet", RIGHT),
    ] as const;
    await vi.waitFor(() => {
      expect(resolvers).toHaveLength(3);
    });
    resolvers[0]?.(FAIL);
    resolvers[1]?.(FAIL);
    await new Promise((r) => setTimeout(r, 5));
    resolvers[2]?.(PASS);
    await Promise.all(pending);
    expect((await caseJson("case-l-wallet")).matches[0]?.match.status).toBe("handover-arranged");
  });
});
