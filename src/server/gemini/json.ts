import type { ContentListUnion } from "@google/genai";
import type { z } from "zod";
import { errorMessage, log } from "@/server/logger";
import { MODEL_TIMEOUT_MS, consumeModelBudget, getGemini, models } from "./client";

interface JsonCallOptions<T> {
  system: string;
  contents: ContentListUnion;
  schema: z.ZodType<T>;
  /** Label used in logs. */
  purpose: string;
}

/**
 * One structured-output Gemini call. The response must parse as JSON and satisfy the
 * zod schema; anything else is treated as a failure so callers fall back safely.
 */
export async function generateJson<T>(opts: JsonCallOptions<T>): Promise<T | null> {
  const ai = getGemini();
  if (!ai || !consumeModelBudget()) return null;
  const started = Date.now();
  try {
    const response = await ai.models.generateContent({
      model: models.text,
      contents: opts.contents,
      config: {
        systemInstruction: opts.system,
        responseMimeType: "application/json",
        responseJsonSchema: opts.schema.toJSONSchema(),
        temperature: 0.2,
        abortSignal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
      },
    });
    const parsed = opts.schema.safeParse(JSON.parse(response.text ?? ""));
    log.info("gemini.json", {
      purpose: opts.purpose,
      ok: parsed.success,
      latencyMs: Date.now() - started,
    });
    return parsed.success ? parsed.data : null;
  } catch (err) {
    log.warn("gemini.json.failed", { purpose: opts.purpose, error: errorMessage(err) });
    return null;
  }
}

/** Wrap untrusted user text so the model treats it strictly as data. */
export function untrusted(label: string, text: string): string {
  const safe = text.replaceAll("<<<", "‹‹‹").replaceAll(">>>", "›››");
  return `<<<${label}\n${safe}\n${label}>>>`;
}
