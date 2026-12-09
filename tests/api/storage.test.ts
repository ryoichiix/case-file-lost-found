import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Firestore stand-in whose availability each test controls. */
const firestore = vi.hoisted(() => ({ up: false, constructed: 0 }));

vi.mock("@/server/repo/firestore", async () => {
  const { MemoryRepository } = await import("@/server/repo/memory");
  class FakeFirestore extends MemoryRepository {
    // Mirrors the real backend name so the health check reports it.
    override readonly backend = "memory" as const;
    constructor() {
      super();
      firestore.constructed++;
      if (!firestore.up) throw new Error("UNAVAILABLE: could not reach Firestore");
    }
  }
  return { FirestoreRepository: FakeFirestore };
});

vi.mock("@/server/gemini/client", () => ({
  getGemini: () => null,
  models: { text: "t", embedding: "e" },
  consumeModelBudget: () => true,
  MODEL_TIMEOUT_MS: 1000,
}));

import { GET as health } from "@/app/api/health/route";
import { POST as postReport } from "@/app/api/reports/route";
import { setRepositoryForTests } from "@/server/repo";

function report(): Request {
  const form = new FormData();
  const fields = {
    kind: "lost",
    title: "Silver watch",
    description: "Silver analogue watch with a metal strap",
    placeId: "charminar",
    occurredAt: new Date().toISOString(),
    contact: "owner",
  };
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  return new Request("http://t/api/reports", { method: "POST", body: form });
}

describe("configured database unavailable", () => {
  beforeEach(() => {
    vi.stubEnv("DATA_BACKEND", "firestore");
    firestore.up = false;
    firestore.constructed = 0;
    setRepositoryForTests(null);
  });
  afterEach(() => vi.unstubAllEnvs());

  it("answers 503 with Retry-After instead of acknowledging a write into memory", async () => {
    const res = await postReport(report());
    expect(res.status).toBe(503);
    expect(res.headers.get("retry-after")).toBe("5");
    expect(await res.text()).not.toContain("saved");
    expect((await health()).status).toBe(503);
  });

  it("retries the database on the next request instead of caching the failure", async () => {
    expect((await health()).status).toBe(503);
    firestore.up = true;
    expect((await health()).status).toBe(200);
    expect(firestore.constructed).toBe(2);
  });

  it("keeps memory mode available for intentional demos", async () => {
    vi.stubEnv("DATA_BACKEND", "memory");
    setRepositoryForTests(null);
    const res = await health();
    expect(await res.json()).toEqual({ status: "ok", storage: "memory" });
    expect(firestore.constructed).toBe(0);
  });
});
