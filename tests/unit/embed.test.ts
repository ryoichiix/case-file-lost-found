import { beforeEach, describe, expect, it, vi } from "vitest";

const embedContent = vi.hoisted(() => vi.fn());

vi.mock("@/server/gemini/client", () => ({
  getGemini: () => ({ models: { embedContent } }),
  models: { text: "t", embedding: "e" },
  consumeModelBudget: () => true,
  MODEL_TIMEOUT_MS: 1000,
}));

import { embedText, embedTexts } from "@/server/gemini/embed";

describe("embeddings", () => {
  beforeEach(() => embedContent.mockReset());

  it("embeds uncached texts in one batched call and caches the results", async () => {
    embedContent.mockResolvedValueOnce({ embeddings: [{ values: [1, 0] }, { values: [0, 1] }] });
    const out = await embedTexts(["red umbrella", "silver watch", "red umbrella"]);
    expect(out).toEqual([
      [1, 0],
      [0, 1],
      [1, 0],
    ]);
    expect(embedContent).toHaveBeenCalledTimes(1);
    expect(embedContent.mock.calls[0]?.[0].contents).toHaveLength(2);
    expect(await embedText("silver watch")).toEqual([0, 1]);
    expect(embedContent).toHaveBeenCalledTimes(1);
  });

  it("returns null when the model fails so matching falls back to lexical similarity", async () => {
    embedContent.mockRejectedValueOnce(new Error("offline"));
    expect(await embedText("brand new text")).toBeNull();
  });
});
