import { errorMessage, log } from "@/server/logger";
import { MODEL_TIMEOUT_MS, consumeModelBudget, getGemini, models } from "./client";

const EMBEDDING_DIMENSIONS = 768;
const MAX_BATCH = 50;
const CACHE_LIMIT = 500;

const cache = new Map<string, number[]>();

const prompt = (text: string): string => `task: lost and found item matching | text: ${text}`;

function remember(key: string, values: number[]): void {
  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next();
    if (!oldest.done) cache.delete(oldest.value);
  }
  cache.set(key, values);
}

async function embedBatch(keys: string[]): Promise<void> {
  const ai = getGemini();
  if (!ai || keys.length === 0 || !consumeModelBudget()) return;
  try {
    const response = await ai.models.embedContent({
      model: models.embedding,
      // One Content per text gives one embedding per text in a single request.
      contents: keys.map((k) => ({ role: "user", parts: [{ text: prompt(k) }] })),
      config: {
        outputDimensionality: EMBEDDING_DIMENSIONS,
        abortSignal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
      },
    });
    response.embeddings?.forEach((e, i) => {
      if (e.values?.length && keys[i]) remember(keys[i], e.values);
    });
  } catch (err) {
    log.warn("gemini.embed.failed", { error: errorMessage(err), count: keys.length });
  }
}

/**
 * Embed item descriptions for semantic matching: uncached texts go out in one batched
 * call, and results are cached by text so a repeat never costs another call. A null
 * entry means the matcher falls back to lexical similarity for that item.
 */
export async function embedTexts(texts: readonly string[]): Promise<(number[] | null)[]> {
  const keys = texts.map((t) => t.slice(0, 2000));
  const missing = [...new Set(keys.filter((k) => !cache.has(k)))];
  for (let i = 0; i < missing.length; i += MAX_BATCH) {
    await embedBatch(missing.slice(i, i + MAX_BATCH));
  }
  return keys.map((k) => cache.get(k) ?? null);
}

/** Embed a single text (see embedTexts). */
export async function embedText(text: string): Promise<number[] | null> {
  const [values] = await embedTexts([text]);
  return values ?? null;
}
