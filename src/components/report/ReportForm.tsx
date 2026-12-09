"use client";

import { useEffect, useRef, useState, type SubmitEvent } from "react";
import type { ReportKind } from "@/lib/types";
import { fillExample } from "./demoExamples";
import { ProgressPanel } from "./ProgressPanel";
import { ItemFields, PrivateFields } from "./ReportFields";
import { useFileReport } from "./useFileReport";

/** Convert the local date-time input to an ISO timestamp with the visitor's offset. */
function toSubmission(form: HTMLFormElement): FormData {
  const data = new FormData(form);
  const local = data.get("occurredLocal");
  data.delete("occurredLocal");
  if (typeof local === "string") data.set("occurredAt", new Date(local).toISOString());
  return data;
}

/** The "report a lost or found item" form with its live agent trace. */
export function ReportForm({ kind }: { kind: ReportKind }) {
  const { phase, status, steps, caseId, submit } = useFileReport();
  const [preview, setPreview] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const busy = phase === "intake" || phase === "investigate";

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function onSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    void submit(toSubmission(e.currentTarget));
  }

  function onFillExample() {
    if (formRef.current) fillExample(formRef.current, kind);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_24rem]">
      <form ref={formRef} onSubmit={onSubmit} className="space-y-5" aria-describedby="form-note">
        <p id="form-note" className="text-sm text-muted">
          All fields are required unless marked optional. Photos are resized and stripped of
          location metadata before storage.
        </p>
        <input type="hidden" name="kind" value={kind} />
        <button
          type="button"
          onClick={onFillExample}
          className="rounded-md border border-line px-3 py-2 text-sm hover:border-amber"
        >
          Fill with a demo example
        </button>
        <ItemFields kind={kind} />
        <PrivateFields
          kind={kind}
          scanning={phase === "intake"}
          preview={preview}
          onPhoto={setPreview}
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-amber px-5 py-3 font-semibold text-ink hover:bg-paper disabled:opacity-60"
        >
          {busy ? "Agents at work…" : "File the case"}
        </button>
      </form>
      <ProgressPanel status={status} steps={steps} caseId={caseId} />
    </div>
  );
}
