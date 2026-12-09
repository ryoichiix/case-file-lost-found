import type { ReportKind } from "@/lib/types";

/** Colour-coded "lost" or "found" label. */
export function KindBadge({ kind }: { kind: ReportKind }) {
  return (
    <span
      className={`rounded px-2 py-0.5 text-xs font-semibold uppercase tracking-wider ${
        kind === "lost" ? "bg-evidence/15 text-evidence" : "bg-ok/15 text-ok"
      }`}
    >
      {kind}
    </span>
  );
}
