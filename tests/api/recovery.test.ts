import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
  "@/server/gemini/client",
  async () => (await import("../support/fakeGemini")).geminiClientMock,
);

import { POST as postReport } from "@/app/api/reports/route";
import { fake } from "../support/fakeGemini";
import {
  answer,
  caseJson,
  confirm,
  events,
  foundPhone,
  getCase,
  ofType,
  PASS,
  reportForm,
  resetWorld,
  RIGHT,
} from "../support/routes";

beforeEach(resetWorld);

async function verifiedClaim(): Promise<string> {
  fake.generateContent.mockResolvedValueOnce(PASS);
  const body = await (await answer("match-wallet", RIGHT)).json();
  return String(body.claimKey);
}

async function notificationCount(reportId: string): Promise<number> {
  return (await caseJson(reportId)).notifications.length;
}

describe("return confirmation is limited to participants", () => {
  it("denies an unrelated visitor with no key or a made-up key", async () => {
    await verifiedClaim();
    expect((await confirm("match-wallet", null)).status).toBe(403);
    expect((await confirm("match-wallet", ["x".repeat(32)])).status).toBe(403);
    const view = await (await getCase("case-l-wallet")).json();
    expect(view.matches[0].match.status).toBe("handover-arranged");
  });

  it("lets the verified claimant close the case, and a retry adds no notifications", async () => {
    const claimKey = await verifiedClaim();
    expect(await (await confirm("match-wallet", [claimKey])).json()).toEqual({
      status: "returned",
    });
    const before = await notificationCount("case-l-wallet");
    const retry = await confirm("match-wallet", [claimKey]);
    expect(await retry.json()).toEqual({ status: "returned" });
    expect(await notificationCount("case-l-wallet")).toBe(before);
  });

  it("lets the finder close the case with the case key issued when they filed", async () => {
    fake.enabled = false;
    const out = await events(await postReport(reportForm(foundPhone)));
    const [saved] = ofType(out, "saved");
    if (!saved) throw new Error("report was not saved");
    const view = await (await getCase(saved.reportId)).json();
    const matchId = view.matches[0].match.id as string;
    expect(JSON.stringify(view)).not.toContain(saved.accessKey);
    expect((await confirm(matchId, [saved.accessKey])).status).toBe(409);
    await answer(matchId, ["A beach at sunset on the lock screen", "a cracked corner"]);
    expect((await confirm(matchId, [saved.accessKey])).status).toBe(200);
  });
});
