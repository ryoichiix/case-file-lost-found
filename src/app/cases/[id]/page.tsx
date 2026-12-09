import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { AgentTrace } from "@/components/AgentTrace";
import { NotificationList, StatusTimeline } from "@/components/CaseParts";
import { KindBadge } from "@/components/ItemCard";
import { MatchPanel } from "@/components/MatchPanel";
import { formatWhen, placeName } from "@/lib/format";
import type { PublicReport } from "@/lib/types";
import { idSchema } from "@/lib/validation";
import { getRepository } from "@/server/repo";
import { getCaseView } from "@/server/services/cases";

export const metadata: Metadata = { title: "Case file — Case File" };

function Dossier({ report }: { report: PublicReport }) {
  const a = report.attributes;
  return (
    <section
      aria-labelledby="dossier-heading"
      className="grid gap-6 rounded-lg border border-line bg-panel/80 p-5 md:grid-cols-[12rem_1fr]"
    >
      {report.imageUrl ? (
        <Image
          src={report.imageUrl}
          alt={a.altText}
          width={192}
          height={192}
          unoptimized
          className="w-48 rounded-md bg-paper object-cover"
        />
      ) : (
        <div className="flex h-48 w-48 items-center justify-center rounded-md border border-dashed border-line text-sm text-muted">
          No photo
        </div>
      )}
      <div className="space-y-3">
        <p>
          <KindBadge kind={report.kind} />{" "}
          <span className="font-mono text-xs text-muted">{report.id}</span>
        </p>
        <h1 id="dossier-heading" className="text-3xl font-bold text-paper">
          {report.title}
        </h1>
        <p className="text-muted">{report.description}</p>
        <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[9rem_1fr]">
          <dt className="text-muted">Category</dt>
          <dd>{a.category}</dd>
          <dt className="text-muted">Colours</dt>
          <dd>{a.colours.join(", ") || "not stated"}</dd>
          <dt className="text-muted">Brand</dt>
          <dd>{a.brand ?? "unknown"}</dd>
          <dt className="text-muted">Marks</dt>
          <dd>{a.distinguishingMarks.join(", ") || "none recorded"}</dd>
          <dt className="text-muted">Place</dt>
          <dd>{placeName(report.placeId)}</dd>
          <dt className="text-muted">{report.kind === "lost" ? "Lost at" : "Found at"}</dt>
          <dd>
            <time dateTime={report.occurredAt}>{formatWhen(report.occurredAt)}</time>
          </dd>
        </dl>
      </div>
    </section>
  );
}

export default async function CasePage(props: { params: Promise<{ id: string }> }) {
  const id = idSchema.safeParse((await props.params).id);
  if (!id.success) notFound();
  const view = await getCaseView(await getRepository(), id.data);
  if (!view) notFound();
  const { report } = view;
  return (
    <div className="space-y-8">
      <Dossier report={report} />
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-8">
          <section aria-labelledby="evidence-heading" className="space-y-4">
            <h2 id="evidence-heading" className="font-type text-2xl text-paper">
              Evidence: potential matches
            </h2>
            {view.matches.length === 0 ? (
              <p className="text-muted">
                No confident match yet. The case stays open and the Detective Agent re-checks it
                whenever a new report is filed.
              </p>
            ) : (
              view.matches.map((m) => (
                <MatchPanel key={m.match.id} view={m} subjectKind={report.kind} />
              ))
            )}
          </section>
          <section aria-labelledby="trace-heading" className="space-y-3">
            <h2 id="trace-heading" className="font-type text-2xl text-paper">
              Agent trace
            </h2>
            {view.runs.length === 0 ? (
              <p className="text-sm text-muted">
                This case was linked by another case&apos;s investigation.
              </p>
            ) : (
              view.runs.map((run) => (
                <div key={run.id} className="space-y-2">
                  <p className="text-sm text-muted">
                    Planner:{" "}
                    {run.planner === "gemini"
                      ? "Gemini function calling"
                      : "deterministic fallback"}{" "}
                    · {run.summary}
                  </p>
                  <AgentTrace steps={run.steps} />
                </div>
              ))
            )}
          </section>
        </div>
        <aside className="space-y-8">
          <section
            aria-labelledby="status-heading"
            className="rounded-lg border border-line bg-panel/80 p-4"
          >
            <h2 id="status-heading" className="mb-3 font-type text-xl text-paper">
              Recovery timeline
            </h2>
            <StatusTimeline status={report.status} events={report.timeline} />
          </section>
          <section
            aria-labelledby="notes-heading"
            className="rounded-lg border border-line bg-panel/80 p-4"
          >
            <h2 id="notes-heading" className="mb-3 font-type text-xl text-paper">
              Notifications
            </h2>
            <NotificationList items={view.notifications} />
          </section>
        </aside>
      </div>
    </div>
  );
}
