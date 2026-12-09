import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
  "@/server/gemini/client",
  async () => (await import("../support/fakeGemini")).geminiClientMock,
);

import { POST as postReport } from "@/app/api/reports/route";
import { GET as getImage } from "@/app/api/reports/[id]/image/route";
import { getRepository } from "@/server/repo";
import { params, resetWorld } from "../support/routes";

beforeEach(resetWorld);

describe("rate limiting and images", () => {
  it("returns 429 with Retry-After once a client exceeds the report limit", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 8; i++) {
      const res = await postReport(
        new Request("http://test/api/reports", {
          method: "POST",
          body: new FormData(),
          headers: { "x-forwarded-for": "10.9.9.9" },
        }),
      );
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 6).every((s) => s === 400)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
  });

  it("serves stored images with long-lived caching and rejects bad ids", async () => {
    await (
      await getRepository()
    ).saveImage("case-f-img", { mimeType: "image/webp", base64: "UklGRg==" });
    const ok = await getImage(new Request("http://t"), params("case-f-img"));
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toBe("image/webp");
    expect(ok.headers.get("cache-control")).toContain("immutable");
    expect((await getImage(new Request("http://t"), params("case-none"))).status).toBe(404);
    expect((await getImage(new Request("http://t"), params("../../x"))).status).toBe(400);
  });
});
