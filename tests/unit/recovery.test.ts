import { describe, expect, it } from "vitest";
import { advance, canAdvance, suggestHandover } from "@/lib/recovery";
import type { Report } from "@/lib/types";

const report = { status: "reported", timeline: [] } as unknown as Report;

describe("recovery workflow", () => {
  it("only moves status forward", () => {
    expect(canAdvance("reported", "verifying")).toBe(true);
    expect(canAdvance("returned", "verifying")).toBe(false);
    const r = advance(report, "verifying", "note", "2026-12-09T00:00:00Z");
    expect(r.status).toBe("verifying");
    expect(r.timeline).toHaveLength(1);
    expect(advance(r, "reported", "back", "x")).toBe(r);
  });

  it("suggests a staffed daylight handover at the found location", () => {
    const h = suggestHandover({ placeId: "charminar" }, new Date("2026-12-09T03:00:00Z"));
    expect(h?.placeName).toBe("Charminar");
    expect(h?.spot).toMatch(/police/i);
    expect(h?.window).toMatch(/IST$/);
    expect(suggestHandover({ placeId: "nowhere" }, new Date())).toBeNull();
  });
});
