import { formatWhen, percent } from "@/lib/format";
import { STATUS_LABEL, STATUS_ORDER } from "@/lib/recovery";
import type { CaseStatus, CaseNotification, SignalBreakdown } from "@/lib/types";
import { WEIGHTS } from "@/lib/matching/score";

const SIGNAL_LABEL: Record<keyof SignalBreakdown, string> = {
  semantic: "Description & image similarity",
  attributes: "Attribute overlap",
  time: "Timestamp plausibility",
  location: "Location proximity",
};

/** Signals in display order (typed, so no cast is needed when iterating). */
const SIGNAL_KEYS: readonly (keyof SignalBreakdown)[] = [
  "semantic",
  "attributes",
  "time",
  "location",
];

/** Per-signal breakdown of a match score, as labelled meters with numbers. */
export function SignalBars({ signals }: { signals: SignalBreakdown }) {
  return (
    <dl className="space-y-2">
      {SIGNAL_KEYS.map((k) => (
        <div key={k} className="grid grid-cols-[1fr_auto] gap-x-2 text-sm">
          <dt>
            {SIGNAL_LABEL[k]} <span className="text-muted">(weight {percent(WEIGHTS[k])})</span>
          </dt>
          <dd className="font-mono">{percent(signals[k])}</dd>
          <dd className="col-span-2 mt-1 h-2 rounded bg-ink" aria-hidden="true">
            <div className="h-2 rounded bg-evidence" style={{ width: percent(signals[k]) }} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Recovery status timeline: reached stages show when they happened. */
export function StatusTimeline({
  status,
  events,
}: {
  status: CaseStatus;
  events: { at: string; status: CaseStatus; note: string }[];
}) {
  const reached = STATUS_ORDER.indexOf(status);
  return (
    <ol className="space-y-3">
      {STATUS_ORDER.map((s, i) => {
        const done = i <= reached;
        // Latest event per stage; a reopened case shows only the stages it has reached now.
        const event = done ? events.findLast((e) => e.status === s) : undefined;
        return (
          <li key={s} className="flex gap-3" aria-current={s === status ? "step" : undefined}>
            <span
              aria-hidden="true"
              className={`mt-1 size-3 shrink-0 rounded-full ${done ? "bg-ok" : "border border-line"}`}
            />
            <div>
              <p className={done ? "font-medium" : "text-muted"}>
                {STATUS_LABEL[s]}
                <span className="sr-only">{done ? " (completed)" : " (pending)"}</span>
              </p>
              {event ? (
                <p className="text-sm text-muted">
                  <time dateTime={event.at}>{formatWhen(event.at)}</time> · {event.note}
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Notifications for one case, newest first, announced politely to screen readers. */
export function NotificationList({ items }: { items: CaseNotification[] }) {
  if (items.length === 0) return <p className="text-sm text-muted">No notifications yet.</p>;
  return (
    <ul className="space-y-2" aria-live="polite">
      {items.map((n) => (
        <li key={n.id} className="rounded-md border border-line bg-ink/60 p-3 text-sm">
          <p>{n.message}</p>
          <p className="text-xs text-muted">
            <time dateTime={n.createdAt}>{formatWhen(n.createdAt)}</time>
          </p>
        </li>
      ))}
    </ul>
  );
}
