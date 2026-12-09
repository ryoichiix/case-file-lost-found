import { percent } from "@/lib/format";
import type { TraceStep } from "@/lib/types";

const TOOL_LABEL: Record<string, string> = {
  search_candidates: "Searched candidates",
  open_verification: "Opened ownership verification",
  finish: "Closed investigation",
};

function prettyOutput(output: string): string {
  if (!output.startsWith("[")) return output;
  try {
    const rows = JSON.parse(output) as { candidateId: string; total: number }[];
    return rows.map((r) => `${r.candidateId}: ${percent(r.total)}`).join(" · ");
  } catch {
    return output;
  }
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
