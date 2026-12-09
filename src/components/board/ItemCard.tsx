import Image from "next/image";
import Link from "next/link";
import { formatWhen, placeName } from "@/lib/format";
import { STATUS_LABEL } from "@/lib/recovery";
import type { PublicReport } from "@/lib/types";

/** Colour-coded "lost" or "found" label. */
export function KindBadge({ kind }: { kind: PublicReport["kind"] }) {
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

/** A case card pinned to the board. The whole card is one link to the case file. */
export function ItemCard({ report }: { report: PublicReport }) {
  return (
    <article className="relative h-full rounded-lg border border-line bg-panel p-3 shadow-lg shadow-black/30">
      <span
        aria-hidden="true"
        className="pin absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rounded-full bg-evidence"
      />
      <div className="flex gap-3">
        {report.imageUrl ? (
          <Image
            src={report.imageUrl}
            alt={report.attributes.altText}
            width={72}
            height={72}
            unoptimized
            className="size-18 shrink-0 rounded-md bg-paper object-cover"
          />
        ) : null}
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <KindBadge kind={report.kind} />
            <span className="text-xs text-muted">{STATUS_LABEL[report.status]}</span>
          </div>
          <h4 className="mt-1 truncate font-semibold">
            <Link
              href={`/cases/${report.id}`}
              className="after:absolute after:inset-0 after:content-[''] hover:underline"
            >
              {report.title}
            </Link>
          </h4>
          <p className="truncate text-sm text-muted">{placeName(report.placeId)}</p>
          <p className="text-xs text-muted">
            <time dateTime={report.occurredAt}>{formatWhen(report.occurredAt)}</time>
          </p>
        </div>
      </div>
    </article>
  );
}
