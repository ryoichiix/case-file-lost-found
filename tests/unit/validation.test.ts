import { describe, expect, it } from "vitest";
import { MAX_UPLOAD_BYTES } from "@/lib/limits";
import { checkUpload, sniffImageType } from "@/lib/upload";
import {
  answersInputSchema,
  idSchema,
  intakeOutputSchema,
  reportInputSchema,
} from "@/lib/validation";
import { drainLines } from "@/lib/ndjson";
import { fallbackAttributes } from "@/lib/intake-fallback";
import { DailyBudget, RateLimiter } from "@/lib/rate-limit";

const base = {
  kind: "found",
  title: "Silver watch",
  description: "Silver analogue watch with a metal strap",
  placeId: "charminar",
  occurredAt: new Date(Date.now() - 3_600_000).toISOString(),
  hiddenDetails: "Engraving on the back",
  contact: "desk",
};

describe("reportInputSchema", () => {
  it("accepts a valid report", () => {
    expect(reportInputSchema.safeParse(base).success).toBe(true);
  });

  it("rejects unknown places, over-long text and stale dates", () => {
    expect(reportInputSchema.safeParse({ ...base, placeId: "mars" }).success).toBe(false);
    expect(reportInputSchema.safeParse({ ...base, title: "x".repeat(81) }).success).toBe(false);
    const old = new Date(Date.now() - 90 * 86_400_000).toISOString();
    expect(reportInputSchema.safeParse({ ...base, occurredAt: old }).success).toBe(false);
  });

  it("requires finders to record a private detail", () => {
    expect(reportInputSchema.safeParse({ ...base, hiddenDetails: "" }).success).toBe(false);
    expect(reportInputSchema.safeParse({ ...base, kind: "lost", hiddenDetails: "" }).success).toBe(
      true,
    );
  });
});

describe("other schemas", () => {
  it("validates answers, ids and model output", () => {
    const claimKey = "k".repeat(32);
    expect(answersInputSchema.safeParse({ answers: ["a"], claimKey }).success).toBe(true);
    expect(answersInputSchema.safeParse({ answers: ["a"] }).success).toBe(false);
    expect(answersInputSchema.safeParse({ answers: ["a"], claimKey: "short" }).success).toBe(false);
    expect(answersInputSchema.safeParse({ answers: [], claimKey }).success).toBe(false);
    expect(answersInputSchema.safeParse({ answers: ["x".repeat(201)], claimKey }).success).toBe(
      false,
    );
    expect(idSchema.safeParse("case-f-watch").success).toBe(true);
    expect(idSchema.safeParse("../etc/passwd").success).toBe(false);
    expect(intakeOutputSchema.safeParse({ category: "spaceship" }).success).toBe(false);
  });
});

describe("upload checks", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const webp = new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ");
  const gif = new TextEncoder().encode("GIF89a......");

  it("detects real image types from magic bytes", () => {
    expect(sniffImageType(jpeg)).toBe("image/jpeg");
    expect(sniffImageType(png)).toBe("image/png");
    expect(sniffImageType(webp)).toBe("image/webp");
    expect(sniffImageType(gif)).toBeNull();
    expect(sniffImageType(new Uint8Array(3))).toBeNull();
  });

  it("rejects empty, oversized and disallowed files", () => {
    expect(checkUpload(new Uint8Array()).ok).toBe(false);
    expect(checkUpload(new Uint8Array(MAX_UPLOAD_BYTES + 1)).ok).toBe(false);
    expect(checkUpload(gif).ok).toBe(false);
    expect(checkUpload(jpeg)).toEqual({ ok: true, type: "image/jpeg" });
  });
});

describe("helpers", () => {
  it("drains complete NDJSON lines and keeps the remainder", () => {
    const { lines, rest } = drainLines('{"a":1}\nbad json\n{"b":2}\n{"c"');
    expect(lines).toEqual([{ a: 1 }, { b: 2 }]);
    expect(rest).toBe('{"c"');
  });

  it("extracts attributes from text when the model is unavailable", () => {
    const a = fallbackAttributes("Lost Samsung phone", "black phone in a green cover");
    expect(a.category).toBe("phone");
    expect(a.brand).toBe("Samsung");
    expect(a.colours).toEqual(expect.arrayContaining(["black", "green"]));
    expect(fallbackAttributes("Thing", "an odd object").category).toBe("other");
  });

  it("rate limiter allows up to the limit per window", () => {
    const rl = new RateLimiter(2, 1000);
    expect(rl.check("ip", 0)).toBe(true);
    expect(rl.check("ip", 1)).toBe(true);
    expect(rl.check("ip", 2)).toBe(false);
    expect(rl.check("ip", 1001)).toBe(true);
  });

  it("daily budget refuses calls past the cap and resets the next day", () => {
    const b = new DailyBudget(1);
    expect(b.tryConsume(new Date("2026-12-09T01:00:00Z"))).toBe(true);
    expect(b.tryConsume(new Date("2026-12-09T02:00:00Z"))).toBe(false);
    expect(b.tryConsume(new Date("2026-12-10T01:00:00Z"))).toBe(true);
  });
});

describe("daily model-call cap", () => {
  it("falls back to the default for empty, invalid or non-positive values", async () => {
    const { parseDailyCap } = await import("@/lib/rate-limit");
    expect(parseDailyCap("250")).toBe(250);
    expect(parseDailyCap(undefined)).toBe(1500);
    expect(parseDailyCap("")).toBe(1500);
    expect(parseDailyCap("lots")).toBe(1500);
    expect(parseDailyCap("0")).toBe(1500);
  });
});
