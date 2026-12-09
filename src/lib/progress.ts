import { isRecord, stringField } from "@/lib/guards";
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

/** String fields each event type must carry. */
const REQUIRED_FIELDS: Readonly<Record<ProgressEvent["type"], readonly string[]>> = {
  stage: ["stage", "message"],
  saved: ["reportId", "intake", "accessKey"],
  step: [],
  done: ["reportId", "summary", "planner"],
  error: ["message"],
};

function isTraceStep(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.step === "number" &&
    ["tool", "input", "output", "at"].every((key) => stringField(value, key) !== null)
  );
}

function isEventType(type: string | null): type is ProgressEvent["type"] {
  return type !== null && Object.hasOwn(REQUIRED_FIELDS, type);
}

/** Runtime guard for one parsed stream line (the network is untrusted input). */
export function isProgressEvent(value: unknown): value is ProgressEvent {
  const type = stringField(value, "type");
  if (!isEventType(type)) return false;
  if (type === "step") return isRecord(value) && isTraceStep(value.step);
  return REQUIRED_FIELDS[type].every((key) => stringField(value, key) !== null);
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
