import { reportInputSchema, type ReportInput } from "@/lib/validation";
import {
  clientKey,
  jsonError,
  reportLimiter,
  tooManyRequests,
  withRepository,
} from "@/server/http";
import { errorMessage, log } from "@/server/logger";
import type { Repository } from "@/server/repo/types";
import { processUpload, type ProcessedImage } from "@/server/services/images";
import { fileReport, type ProgressEvent } from "@/server/services/reports";

/** Agent runs make several model calls; allow up to a minute on serverless hosts. */
export const maxDuration = 60;

const FIELDS = [
  "kind",
  "title",
  "description",
  "placeId",
  "occurredAt",
  "hiddenDetails",
  "contact",
];

async function readImage(form: FormData): Promise<ProcessedImage | null | { error: string }> {
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return null;
  const result = await processUpload(new Uint8Array(await file.arrayBuffer()));
  return result.ok ? result.image : { error: result.error };
}

/**
 * File a lost or found report. Responds with a stream of newline-delimited JSON
 * progress events so the agent trace appears live while the agents work.
 */
export async function POST(request: Request) {
  if (!reportLimiter.check(clientKey(request))) return tooManyRequests();
  const form = await request.formData().catch(() => null);
  if (!form) return jsonError(400, "Expected multipart form data.");
  const fields = Object.fromEntries(FIELDS.map((k) => [k, form.get(k) ?? undefined]));
  const input = reportInputSchema.safeParse(fields);
  if (!input.success) {
    const issue = input.error.issues[0];
    return jsonError(400, `${issue?.path.join(".") || "input"}: ${issue?.message ?? "invalid"}`);
  }
  const image = await readImage(form);
  if (image && "error" in image) return jsonError(400, image.error);
  return withRepository(async (repo) => streamReport(repo, input.data, image));
}

/** Stream progress events; the report is acknowledged ("saved") only after it is persisted. */
function streamReport(repo: Repository, input: ReportInput, image: ProcessedImage | null) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (e: ProgressEvent | { type: "error"; message: string }) =>
        controller.enqueue(encoder.encode(`${JSON.stringify(e)}\n`));
      try {
        await fileReport(repo, input, image, emit);
      } catch (err) {
        log.error("report.failed", { error: errorMessage(err) });
        emit({
          type: "error",
          message: "Something went wrong while filing the report. Please retry.",
        });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
