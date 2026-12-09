import type { AgentRun, TraceStep } from "@/lib/types";

/**
 * Newline-delimited JSON events streamed while a report is filed. Shared by the
 * server (emitter) and the browser (consumer), so both sides agree on one contract.
 */
export type ProgressEvent =
  | { type: "stage"; stage: "intake" | "investigate"; message: string }
  | { type: "saved"; reportId: string; intake: "gemini" | "fallback"; accessKey: string }
  | { type: "step"; step: TraceStep }
  | { type: "done"; reportId: string; summary: string; planner: AgentRun["planner"] }
  | { type: "error"; message: string };

const EVENT_TYPES: ReadonlySet<string> = new Set(["stage", "saved", "step", "done", "error"]);

/** Runtime guard for one parsed stream line (the network is untrusted input). */
export function isProgressEvent(value: unknown): value is ProgressEvent {
  if (typeof value !== "object" || value === null || !("type" in value)) return false;
  return typeof value.type === "string" && EVENT_TYPES.has(value.type);
}

export type Phase = "idle" | "intake" | "investigate" | "done" | "error";

export interface ProgressState {
  phase: Phase;
  status: string;
  steps: TraceStep[];
  caseId: string | null;
}

export type ProgressAction =
  ProgressEvent | { type: "start" } | { type: "failed"; message: string };

export const initialProgress: ProgressState = {
  phase: "idle",
  status: "",
  steps: [],
  caseId: null,
};

const INTAKE_LABEL = {
  gemini: "Gemini vision analysed the evidence.",
  fallback: "Attributes were read from your description.",
} as const;

/** Pure state transitions for the live "file a report" panel. */
export function progressReducer(state: ProgressState, action: ProgressAction): ProgressState {
  switch (action.type) {
    case "start":
      return { ...initialProgress, phase: "intake", status: "Uploading the report." };
    case "stage":
      return { ...state, phase: action.stage, status: action.message };
    case "saved":
      return {
        ...state,
        caseId: action.reportId,
        status: `Case saved. ${INTAKE_LABEL[action.intake]}`,
      };
    case "step":
      return { ...state, steps: [...state.steps, action.step] };
    case "done":
      return { ...state, phase: "done", status: `Case filed. ${action.summary}` };
    case "error":
    case "failed":
      return { ...state, phase: "error", status: action.message };
  }
}
