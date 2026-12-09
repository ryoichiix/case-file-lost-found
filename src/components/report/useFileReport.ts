"use client";

import { useState } from "react";
import { readNdjson } from "@/lib/ndjson";
import type { TraceStep } from "@/lib/types";
import { rememberCaseKey } from "@/components/shared/participantKeys";

export type Phase = "idle" | "intake" | "investigate" | "done" | "error";

interface StreamEvent {
  type: string;
  stage?: "intake" | "investigate";
  message?: string;
  step?: TraceStep;
  reportId?: string;
  intake?: "gemini" | "fallback";
  accessKey?: string;
  summary?: string;
}

const INTAKE_LABEL = {
  gemini: "Gemini vision analysed the evidence.",
  fallback: "Attributes were read from your description.",
};

/** Submits the report form and follows the server's live progress stream. */
export function useFileReport() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [status, setStatus] = useState("");
  const [steps, setSteps] = useState<TraceStep[]>([]);
  const [caseId, setCaseId] = useState<string | null>(null);

  function handle(e: StreamEvent): boolean {
    if (e.type === "stage") {
      setPhase(e.stage === "intake" ? "intake" : "investigate");
      setStatus(e.message ?? "");
    } else if (e.type === "saved" && e.reportId) {
      if (e.accessKey) rememberCaseKey(e.reportId, e.accessKey);
      setCaseId(e.reportId);
      setStatus(`Case saved. ${INTAKE_LABEL[e.intake ?? "fallback"]}`);
    } else if (e.type === "step" && e.step) {
      const step = e.step;
      setSteps((prev) => [...prev, step]);
    } else if (e.type === "done") {
      setPhase("done");
      setStatus(`Case filed. ${e.summary ?? ""}`);
      return true;
    } else if (e.type === "error") {
      setPhase("error");
      setStatus(e.message ?? "Something went wrong.");
      return true;
    }
    return false;
  }

  async function submit(form: FormData) {
    setPhase("intake");
    setSteps([]);
    setCaseId(null);
    setStatus("Uploading the report.");
    try {
      const res = await fetch("/api/reports", { method: "POST", body: form });
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setPhase("error");
        setStatus(body?.error ?? "The report could not be filed.");
        return;
      }
      let finished = false;
      await readNdjson(res.body, (line) => {
        finished = handle(line as StreamEvent) || finished;
      });
      if (!finished) {
        setPhase("error");
        setStatus("The connection ended early. If your case was saved, open it to see the result.");
      }
    } catch {
      setPhase("error");
      setStatus("Network error. Please try again.");
    }
  }

  return { phase, status, steps, caseId, submit };
}
