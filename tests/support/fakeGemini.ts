import { vi } from "vitest";

/** Scripted stand-in for the Gemini SDK so routes run without network or credentials. */
export const fake = {
  generateContent: vi.fn(),
  embedContent: vi.fn(),
  enabled: true,
};

/** Module mock for `@/server/gemini/client`, used via `vi.mock` in API tests. */
export const geminiClientMock = {
  getGemini: () =>
    fake.enabled
      ? { models: { generateContent: fake.generateContent, embedContent: fake.embedContent } }
      : null,
  models: { text: "test-model", embedding: "test-embedding" },
  consumeModelBudget: () => true,
  MODEL_TIMEOUT_MS: 1000,
};
