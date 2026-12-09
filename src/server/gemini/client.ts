import { GoogleGenAI } from "@google/genai";
import { DailyBudget, parseDailyCap } from "@/lib/rate-limit";

let client: GoogleGenAI | null | undefined;

/**
 * Gemini client. In production (Vercel) it uses the Gemini Developer API with
 * GEMINI_API_KEY from an encrypted environment variable. Setting
 * GOOGLE_GENAI_USE_VERTEXAI=true switches to Vertex AI with Application Default
 * Credentials instead. Returns null when neither is configured, which switches every
 * agent to its deterministic fallback.
 */
export function getGemini(): GoogleGenAI | null {
  if (client !== undefined) return client;
  const project = process.env.GOOGLE_CLOUD_PROJECT;
  if (process.env.GOOGLE_GENAI_USE_VERTEXAI === "true" && project) {
    client = new GoogleGenAI({
      vertexai: true,
      project,
      location: process.env.GOOGLE_CLOUD_LOCATION ?? "global",
    });
  } else if (process.env.GEMINI_API_KEY) {
    client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  } else {
    client = null;
  }
  return client;
}

export const models = {
  get text(): string {
    return process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";
  },
  get embedding(): string {
    return process.env.GEMINI_EMBEDDING_MODEL ?? "gemini-embedding-2";
  },
};

/** One budget per process, shared across route bundles via globalThis. */
const shared = globalThis as typeof globalThis & { __caseFileBudget?: DailyBudget };
const budget = (shared.__caseFileBudget ??= new DailyBudget(
  parseDailyCap(process.env.DAILY_MODEL_CALL_CAP),
));

/** Spend guard: every model call must pass through here first. */
export function consumeModelBudget(): boolean {
  return budget.tryConsume();
}

export const MODEL_TIMEOUT_MS = 15_000;
