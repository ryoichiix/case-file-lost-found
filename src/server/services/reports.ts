import { describeForMatching } from "@/lib/matching/score";
import { STATUS_LABEL } from "@/lib/recovery";
import type { AgentRun, Report, TraceStep } from "@/lib/types";
import type { ReportInput } from "@/lib/validation";
import { redactSecret } from "@/lib/verification/grade";
import { analyseItem } from "@/server/agents/intake";
import { investigate } from "@/server/agents/orchestrator";
import { embedText } from "@/server/gemini/embed";
import type { Repository } from "@/server/repo/types";
import type { ProcessedImage } from "./images";

export type ProgressEvent =
  | { type: "stage"; stage: "intake" | "investigate"; message: string }
  | { type: "saved"; reportId: string; intake: "gemini" | "fallback" }
  | { type: "step"; step: TraceStep }
  | { type: "done"; reportId: string; summary: string; planner: AgentRun["planner"] };

/**
 * Full intake-to-investigation pipeline for one report: analyse the photo and text,
 * embed it, persist it, then let the detective agent run. Progress is streamed.
 */
export async function fileReport(
  repo: Repository,
  input: ReportInput,
  image: ProcessedImage | null,
  emit: (event: ProgressEvent) => void,
): Promise<Report> {
  emit({ type: "stage", stage: "intake", message: "Intake Agent is examining the evidence." });
  const intake = await analyseItem({
    title: input.title,
    description: input.description,
    image: image ? { mimeType: image.mimeType, base64: image.base64 } : null,
  });
  const id = `case-${input.kind === "lost" ? "l" : "f"}-${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();
  if (image) await repo.saveImage(id, { mimeType: image.mimeType, base64: image.base64 });
  const draft: Report = {
    id,
    kind: input.kind,
    title: input.title,
    description: input.description,
    placeId: input.placeId,
    occurredAt: new Date(input.occurredAt).toISOString(),
    createdAt: now,
    imageUrl: image ? `/api/reports/${id}/image` : null,
    attributes:
      input.kind === "found"
        ? redactSecret(intake.attributes, input.hiddenDetails)
        : intake.attributes,
    hiddenDetails: input.hiddenDetails,
    contact: input.contact,
    status: "reported",
    timeline: [{ at: now, status: "reported", note: STATUS_LABEL.reported }],
    embedding: null,
  };
  const report = { ...draft, embedding: await embedText(describeForMatching(draft)) };
  await repo.saveReport(report);
  emit({ type: "saved", reportId: id, intake: intake.source });
  emit({
    type: "stage",
    stage: "investigate",
    message: "Detective Agent is searching for matches.",
  });
  const run = await investigate(repo, report, (step) => emit({ type: "step", step }));
  emit({ type: "done", reportId: id, summary: run.summary, planner: run.planner });
  return report;
}
