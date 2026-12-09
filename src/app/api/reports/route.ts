import type { z } from "zod";
import { reportInputSchema, type ReportInput } from "@/lib/validation";
import {
  clientKey,
  jsonError,
  NO_STORE,
  reportLimiter,
  tooManyRequests,
  withRepository,
} from "@/server/http";
import { errorMessage, log } from "@/server/logger";
import type { Repository } from "@/server/repo/types";
import { processUpload, type ProcessedImage } from "@/server/services/images";
import type { ProgressEvent } from "@/lib/progress";
import { fileReport } from "@/server/services/reports";

/** Agent runs make several model calls; allow up to a minute on serverless hosts. */
export const maxDuration = 60;

/** Form fields read from the multipart body: exactly the schema's keys. */
const FIELDS = Object.keys(reportInputSchema.shape);

/** First validation issue as "field: message" for the reporter. */
function describeIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Invalid input.";
  const field = issue.path.join(".");
  return field ? `${field}: ${issue.message}` : issue.message;
}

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
export async function POST(request: Request): Promise<Response> {
  if (!reportLimiter.check(clientKey(request))) return tooManyRequests();
  const form = await request.formData().catch(() => null);
  if (!form) return jsonError(400, "Expected multipart form data.");
  const input = reportInputSchema.safeParse(
    Object.fromEntries(FIELDS.map((k) => [k, form.get(k) ?? undefined])),
  );
  if (!input.success) return jsonError(400, describeIssue(input.error));
  const image = await readImage(form);
  if (image && "error" in image) return jsonError(400, image.error);
  return withRepository((repo) => streamReport(repo, input.data, image));
}

/** Stream progress events; the report is acknowledged ("saved") only after it is persisted. */
function streamReport(
  repo: Repository,
  input: ReportInput,
  image: ProcessedImage | null,
): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (e: ProgressEvent): void => {
        controller.enqueue(encoder.encode(`${JSON.stringify(e)}\n`));
      };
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
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", ...NO_STORE },
  });
}
