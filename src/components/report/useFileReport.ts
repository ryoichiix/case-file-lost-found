"use client";

import { useReducer } from "react";
import { readNdjson } from "@/lib/ndjson";
import { initialProgress, isProgressEvent, progressReducer } from "@/lib/progress";
import { rememberCaseKey } from "@/components/shared/participantKeys";

async function errorOf(res: Response): Promise<string> {
  const body: unknown = await res.json().catch(() => null);
  const error = typeof body === "object" && body !== null && "error" in body ? body.error : null;
  return typeof error === "string" ? error : "The report could not be filed.";
}

/** Submits the report form and follows the server's live progress stream. */
export function useFileReport() {
  const [state, dispatch] = useReducer(progressReducer, initialProgress);

  async function submit(form: FormData): Promise<void> {
    dispatch({ type: "start" });
    try {
      const res = await fetch("/api/reports", { method: "POST", body: form });
      if (!res.ok || !res.body) {
        dispatch({ type: "failed", message: await errorOf(res) });
        return;
      }
      // Mutated inside the stream callback, so it lives on an object.
      const stream = { finished: false };
      await readNdjson(res.body, (line) => {
        if (!isProgressEvent(line)) return;
        if (line.type === "saved") rememberCaseKey(line.reportId, line.accessKey);
        stream.finished ||= line.type === "done" || line.type === "error";
        dispatch(line);
      });
      if (!stream.finished) {
        const message =
          "The connection ended early. If your case was saved, open it to see the result.";
        dispatch({ type: "failed", message });
      }
    } catch {
      dispatch({ type: "failed", message: "Network error. Please try again." });
    }
  }

  return { ...state, submit };
}
