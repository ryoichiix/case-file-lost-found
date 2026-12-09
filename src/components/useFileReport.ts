"use client";

import { useState } from "react";
import { readNdjson } from "@/lib/ndjson";
import type { TraceStep } from "@/lib/types";

export type Phase = "idle" | "intake" | "investigate" | "done" | "error";

interface StreamEvent {
  type: string;
  message?: string;
  step?: TraceStep;
  reportId?: string;
  summary?: string;
}

/** Submits the report form and follows the server's live progress stream. */
export function useFileReport() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [status, setStatus] = useState("");
  const [steps, setSteps] = useState<TraceStep[]>([]);
  const [caseId, setCaseId] = useState<string | null>(null);

  const handle = (raw: unknown) => {
    const e = raw as StreamEvent;
    if (e.type === "stage") {
      setPhase(e.message?.startsWith("Intake") ? "intake" : "investigate");
      setStatus(e.message ?? "");
    } else if (e.type === "step" && e.step) {
      const step = e.step;
      setSteps((prev) => [...prev, step]);
    } else if (e.type === "done" && e.reportId) {
      setPhase("done");
      setCaseId(e.reportId);
      setStatus(`Case filed. ${e.summary ?? ""}`);
    } else if (e.type === "error") {
      setPhase("error");
      setStatus(e.message ?? "Something went wrong.");
    }
  };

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
      await readNdjson(res.body, handle);
    } catch {
      setPhase("error");
      setStatus("Network error. Please try again.");
    }
  }

  return { phase, status, steps, caseId, submit };
}
