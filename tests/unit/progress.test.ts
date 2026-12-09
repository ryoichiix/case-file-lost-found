import { describe, expect, it } from "vitest";
import {
  initialProgress,
  isProgressEvent,
  progressReducer,
  type ProgressAction,
  type ProgressState,
} from "@/lib/progress";

const run = (actions: ProgressAction[]): ProgressState =>
  actions.reduce(progressReducer, initialProgress);

const step = { step: 1, tool: "search_candidates", input: "{}", output: "[]", at: "t" };

describe("progress stream contract", () => {
  it("accepts only known event shapes from the network", () => {
    expect(isProgressEvent({ type: "step", step })).toBe(true);
    expect(isProgressEvent({ type: "unknown" })).toBe(false);
    expect(isProgressEvent({ type: 3 })).toBe(false);
    expect(isProgressEvent(null)).toBe(false);
    expect(isProgressEvent("done")).toBe(false);
    expect(isProgressEvent({ type: "step" })).toBe(false);
    expect(isProgressEvent({ type: "step", step: { step: "1" } })).toBe(false);
    expect(isProgressEvent({ type: "saved", reportId: "case-l-1" })).toBe(false);
    expect(isProgressEvent({ type: "toString" })).toBe(false);
  });

  it("walks a successful report from upload to filed", () => {
    const state = run([
      { type: "start" },
      { type: "stage", stage: "intake", message: "Intake Agent is examining the evidence." },
      { type: "saved", reportId: "case-l-1", intake: "gemini", accessKey: "k".repeat(32) },
      { type: "stage", stage: "investigate", message: "Detective Agent is searching." },
      { type: "step", step },
      { type: "done", reportId: "case-l-1", summary: "Opened 1 verification.", planner: "gemini" },
    ]);
    expect(state.phase).toBe("done");
    expect(state.caseId).toBe("case-l-1");
    expect(state.steps).toEqual([step]);
    expect(state.status).toBe("Case filed. Opened 1 verification.");
  });

  it("labels the intake source and never stores the access key in state", () => {
    const saved = run([
      { type: "saved", reportId: "case-f-1", intake: "fallback", accessKey: "secret-key" },
    ]);
    expect(saved.status).toContain("read from your description");
    expect(JSON.stringify(saved)).not.toContain("secret-key");
  });

  it("restarts cleanly and reports stream or client failures", () => {
    const failed = run([
      { type: "step", step },
      { type: "error", message: "Storage down." },
    ]);
    expect(failed).toMatchObject({ phase: "error", status: "Storage down." });
    const restarted = progressReducer(failed, { type: "start" });
    expect(restarted).toMatchObject({ phase: "intake", steps: [], caseId: null });
    expect(progressReducer(restarted, { type: "failed", message: "Offline" }).phase).toBe("error");
  });
});
