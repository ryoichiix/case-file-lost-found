import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
  "@/server/gemini/client",
  async () => (await import("../support/fakeGemini")).geminiClientMock,
);

import { POST as postReport } from "@/app/api/reports/route";
import { fake } from "../support/fakeGemini";
import {
  call,
  events,
  foundPhone,
  getCase,
  intake,
  json,
  ofType,
  reportForm,
  resetWorld,
} from "../support/routes";

beforeEach(resetWorld);

describe("POST /api/reports", () => {
  it("rejects invalid input with 400", async () => {
    const res = await postReport(reportForm({ kind: "found", title: "x" }));
    expect(res.status).toBe(400);
  });

  it("runs the Gemini function-calling agent and streams its trace", async () => {
    fake.generateContent
      .mockResolvedValueOnce(json(intake))
      .mockResolvedValueOnce(call("search_candidates"))
      .mockResolvedValueOnce(call("open_verification", { candidateId: "case-l-phone" }))
      .mockResolvedValueOnce(json({ questions: ["What image appears when the phone is locked?"] }))
      .mockResolvedValueOnce(call("finish", { summary: "Matched the lost phone." }));
    const out = await events(await postReport(reportForm(foundPhone)));
    const tools = out.filter((e) => e.type === "step").map((e) => e.step.tool);
    expect(tools).toEqual(["search_candidates", "open_verification", "finish"]);
    const done = out.at(-1);
    expect(done).toMatchObject({ type: "done", planner: "gemini" });
    const view = await (await getCase("case-l-phone")).json();
    expect(view.report.status).toBe("verifying");
    expect(view.matches[0].match.questions).toEqual([
      "What image appears when the phone is locked?",
    ]);
  });

  it("refuses an open_verification the rules do not allow", async () => {
    fake.generateContent
      .mockResolvedValueOnce(json(intake))
      .mockResolvedValueOnce(call("open_verification", { candidateId: "case-l-wallet" }))
      .mockResolvedValueOnce(call("finish", { summary: "done" }));
    const out = await events(await postReport(reportForm(foundPhone)));
    const [step] = ofType(out, "step");
    expect(step?.step.output).toMatch(/^Rejected/);
  });

  it("falls back to the deterministic planner when the model is unavailable", async () => {
    fake.enabled = false;
    const out = await events(await postReport(reportForm(foundPhone)));
    expect(out.at(-1)).toMatchObject({ type: "done", planner: "fallback" });
  });
});

describe("case view never leaks secrets", () => {
  it("omits hidden details and contacts before verification", async () => {
    const res = await getCase("case-f-wallet");
    const text = await res.text();
    expect(text).not.toContain("hiddenDetails");
    expect(text).not.toContain("embedding");
    expect(text).not.toContain("Station volunteer desk");
    expect(JSON.parse(text).matches[0].match).not.toHaveProperty("contacts");
  });

  it("returns 400 for malformed ids and 404 for unknown cases", async () => {
    expect((await getCase("../x")).status).toBe(400);
    expect((await getCase("case-nope")).status).toBe(404);
  });
});
