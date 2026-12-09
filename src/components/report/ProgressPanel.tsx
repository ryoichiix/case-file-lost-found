import Link from "next/link";
import type { TraceStep } from "@/lib/types";
import { AgentTrace } from "@/components/shared/AgentTrace";

/** Live status and agent trace while a report is being filed. */
export function ProgressPanel(props: {
  status: string;
  steps: TraceStep[];
  caseId: string | null;
}) {
  return (
    <section
      aria-labelledby="live-heading"
      className="rounded-lg border border-line bg-panel/80 p-4"
    >
      <h2 id="live-heading" className="font-type text-lg text-paper">
        Live agent trace
      </h2>
      <p role="status" aria-live="polite" className="my-3 text-sm">
        {props.status || "The trace appears here as soon as you file the case."}
      </p>
      <AgentTrace steps={props.steps} />
      {props.caseId ? (
        <Link
          href={`/cases/${props.caseId}`}
          className="mt-4 inline-block rounded-md bg-evidence px-4 py-2 font-semibold text-ink"
        >
          Open the case file
        </Link>
      ) : null}
    </section>
  );
}
