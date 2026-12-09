import { percent } from "@/lib/format";
import { isRecord, parseJson, stringField } from "@/lib/guards";
import type { TraceStep } from "@/lib/types";

const TOOL_LABEL: Record<string, string> = {
  search_candidates: "Searched candidates",
  open_verification: "Opened ownership verification",
  finish: "Closed investigation",
};

/** "case-f-1: 95%" for one candidate row of a search_candidates result, else null. */
function candidateLine(row: unknown): string | null {
  const id = stringField(row, "candidateId");
  const total = isRecord(row) ? row.total : null;
  return id !== null && typeof total === "number" ? `${id}: ${percent(total)}` : null;
}

/** Candidate lists become a readable summary; anything else is shown as written. */
function prettyOutput(output: string): string {
  const rows = output.startsWith("[") ? parseJson(output) : null;
  if (!Array.isArray(rows)) return output;
  const lines = rows.map(candidateLine);
  return lines.every((l) => l !== null) ? lines.join(" · ") : output;
}

/** The agent's audit trail: every tool call, its input and its result. */
export function AgentTrace({ steps }: { steps: TraceStep[] }) {
  if (steps.length === 0) return <p className="text-sm text-muted">No agent steps yet.</p>;
  return (
    <ol className="space-y-2 font-mono text-sm">
      {steps.map((s) => (
        <li key={`${s.step}-${s.tool}`} className="rounded-md border border-line bg-ink/60 p-3">
          <p className="text-amber">
            Step {s.step} · {TOOL_LABEL[s.tool] ?? s.tool}
          </p>
          {s.input !== "{}" ? <p className="break-words text-muted">Input: {s.input}</p> : null}
          <p className="break-words">{prettyOutput(s.output)}</p>
        </li>
      ))}
    </ol>
  );
}
