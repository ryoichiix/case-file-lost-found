import Link from "next/link";
import { percent, placeName } from "@/lib/format";
import type { ReportKind } from "@/lib/types";
import type { CaseMatchView } from "@/server/services/cases";
import { SignalBars } from "./CaseParts";
import { KindBadge } from "@/components/board/ItemCard";
import { PrivateContacts } from "./PrivateContacts";
import { ConfirmReturn } from "./ConfirmReturn";
import { VerifyForm } from "./VerifyForm";

function Recovery({ view }: { view: CaseMatchView }) {
  const { match } = view;
  if (!match.handover) return null;
  return (
    <div className="space-y-3 rounded-md border border-ok/40 bg-ok/5 p-4">
      <h4 className="font-semibold text-ok">Recovery plan</h4>
      <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[8rem_1fr]">
        <dt className="text-muted">Meet at</dt>
        <dd>
          {match.handover.spot}, {match.handover.placeName}
        </dd>
        <dt className="text-muted">When</dt>
        <dd>{match.handover.window}</dd>
      </dl>
      <PrivateContacts matchId={match.id} />
      {match.status === "handover-arranged" ? (
        <ConfirmReturn matchId={match.id} lostId={match.lostId} foundId={match.foundId} />
      ) : null}
    </div>
  );
}

function Verification({ view, isOwnerSide }: { view: CaseMatchView; isOwnerSide: boolean }) {
  const { match } = view;
  if (match.status === "rejected") {
    return <p className="text-sm text-evidence">{match.lastFeedback}</p>;
  }
  if (match.status !== "verifying") return null;
  return (
    <div className="space-y-3 rounded-md border border-amber/40 bg-amber/5 p-4">
      <h4 className="font-semibold text-amber">Verify ownership</h4>
      <p className="text-sm text-muted">
        {isOwnerSide
          ? "Answer the questions below. Contact details unlock only when your answers match the finder's private details."
          : "The owner is answering ownership questions built from your private details."}
      </p>
      {view.demoHint ? <p className="text-sm italic text-paper">{view.demoHint}</p> : null}
      {match.lastFeedback ? <p className="text-sm">{match.lastFeedback}</p> : null}
      <VerifyForm
        matchId={match.id}
        questions={match.questions}
        attemptsLeft={match.maxAttempts - match.attemptsUsed}
      />
    </div>
  );
}

/** One piece of evidence: the counterpart report, the explainable score and next steps. */
export function MatchPanel({
  view,
  subjectKind,
}: {
  view: CaseMatchView;
  subjectKind: ReportKind;
}) {
  const { match, counterpart } = view;
  return (
    <article
      className="space-y-4 rounded-lg border border-line bg-panel p-4"
      aria-labelledby={`${match.id}-h`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={`${match.id}-h`} className="font-semibold">
          <KindBadge kind={counterpart.kind} />{" "}
          <Link className="underline hover:text-amber" href={`/cases/${counterpart.id}`}>
            {counterpart.title}
          </Link>{" "}
          <span className="text-sm text-muted">at {placeName(counterpart.placeId)}</span>
        </h3>
        <p className="rounded bg-evidence px-2 py-0.5 font-bold text-ink">
          {percent(match.score.total)} match
        </p>
      </div>
      <SignalBars signals={match.score.signals} />
      <ul className="list-inside list-disc text-sm text-muted">
        {match.score.reasons.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      <Verification view={view} isOwnerSide={subjectKind === "lost"} />
      <Recovery view={view} />
    </article>
  );
}
