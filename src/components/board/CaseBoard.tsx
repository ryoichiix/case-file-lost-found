import { percent } from "@/lib/format";
import type { PublicReport } from "@/lib/types";
import type { BoardView } from "@/server/services/cases";
import { ItemCard } from "./ItemCard";

const LINK_STATUS: Record<BoardView["links"][number]["status"], string> = {
  verifying: "verifying ownership",
  verified: "verified",
  "handover-arranged": "handover arranged",
  returned: "returned",
  rejected: "rejected",
};

/** Red evidence string with the match confidence. Decorative; the text says the same. */
function EvidenceString({ score, status }: { score: number; status: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 py-2 md:py-0">
      <svg
        className="evidence-string hidden h-10 w-full md:block"
        viewBox="0 0 200 40"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0 20 C 60 40, 140 0, 200 20" />
      </svg>
      <svg className="evidence-string h-10 w-6 md:hidden" viewBox="0 0 24 40" aria-hidden="true">
        <path d="M12 0 C 0 14, 24 26, 12 40" />
      </svg>
      <p className="rounded bg-evidence px-2 py-0.5 text-sm font-bold text-ink">
        {percent(score)} match
      </p>
      <p className="text-xs text-muted">{status}</p>
    </div>
  );
}

/** The case board: linked lost/found pairs joined by evidence strings, then open cases. */
export function CaseBoard({ board }: { board: BoardView }) {
  const byId = new Map(board.reports.map((r) => [r.id, r]));
  const linked = new Set(board.links.flatMap((l) => [l.lostId, l.foundId]));
  const pairs = board.links
    .map((l) => ({ ...l, lost: byId.get(l.lostId), found: byId.get(l.foundId) }))
    .filter((p): p is typeof p & { lost: PublicReport; found: PublicReport } =>
      Boolean(p.lost && p.found),
    );
  const open = board.reports.filter((r) => !linked.has(r.id));

  return (
    <div className="space-y-10">
      <section aria-labelledby="linked-heading">
        <h3 id="linked-heading" className="mb-4 font-type text-lg text-paper">
          Linked evidence
        </h3>
        <ul className="space-y-6">
          {pairs.map((p) => (
            <li
              key={`${p.lostId}-${p.foundId}`}
              className="grid items-center gap-2 md:grid-cols-[1fr_12rem_1fr]"
              aria-label={`${p.lost.title} linked to ${p.found.title}: ${percent(p.score)} match, ${LINK_STATUS[p.status]}`}
            >
              <ItemCard report={p.lost} />
              <EvidenceString score={p.score} status={LINK_STATUS[p.status]} />
              <ItemCard report={p.found} />
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="open-heading">
        <h3 id="open-heading" className="mb-4 font-type text-lg text-paper">
          Open cases awaiting a match
        </h3>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {open.map((r) => (
            <li key={r.id}>
              <ItemCard report={r} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
