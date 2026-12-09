import { errorMessage, log } from "@/server/logger";
import { MODEL_TIMEOUT_MS, consumeModelBudget, getGemini, models } from "./client";

export const EMBEDDING_DIMENSIONS = 768;

const cache = new Map<string, number[]>();
const CACHE_LIMIT = 500;

/**
 * Embed an item description for semantic matching. Results are cached by text so a
 * repeated description never costs a second call. Returns null on any failure and the
 * matcher falls back to lexical similarity.
 */
export async function embedText(text: string): Promise<number[] | null> {
  const key = text.slice(0, 2000);
  const hit = cache.get(key);
  if (hit) return hit;
  const ai = getGemini();
  if (!ai || !consumeModelBudget()) return null;
  try {
    const response = await ai.models.embedContent({
      model: models.embedding,
      contents: `task: lost and found item matching | text: ${key}`,
      config: {
        outputDimensionality: EMBEDDING_DIMENSIONS,
        abortSignal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
      },
    });
    const values = response.embeddings?.[0]?.values;
    if (!values || values.length === 0) return null;
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
    cache.set(key, values);
    return values;
  } catch (err) {
    log.warn("gemini.embed.failed", { error: errorMessage(err) });
    return null;
  }
}
