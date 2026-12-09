import { describe, expect, it } from "vitest";
import { isContacts, isRecord, parseJson, stringField } from "@/lib/guards";
import { oppositeKind, orientPair } from "@/lib/matching/score";
import type { ReportKind } from "@/lib/types";

describe("JSON guards for untrusted input", () => {
  it("recognises plain objects only", () => {
    expect(isRecord({})).toBe(true);
    expect(isRecord(null)).toBe(false);
    expect(isRecord("x")).toBe(false);
  });

  it("reads string fields and ignores anything else", () => {
    expect(stringField({ a: "b" }, "a")).toBe("b");
    expect(stringField({ a: 1 }, "a")).toBeNull();
    expect(stringField({}, "a")).toBeNull();
    expect(stringField(null, "a")).toBeNull();
  });

  it("validates contacts read back from web storage", () => {
    expect(isContacts({ owner: "A", finder: "B" })).toBe(true);
    expect(isContacts({ owner: "A" })).toBe(false);
    expect(isContacts({ owner: "A", finder: 7 })).toBe(false);
  });

  it("parses JSON without throwing", () => {
    expect(parseJson('{"a":1}')).toEqual({ a: 1 });
    expect(parseJson("{oops")).toBeNull();
    expect(parseJson(null)).toBeNull();
  });
});

describe("pair orientation", () => {
  it("always yields [lost, found] and the opposite kind", () => {
    const lost: { kind: ReportKind; id: string } = { kind: "lost", id: "l" };
    const found: { kind: ReportKind; id: string } = { kind: "found", id: "f" };
    expect(orientPair(lost, found)).toEqual([lost, found]);
    expect(orientPair(found, lost)).toEqual([lost, found]);
    expect(oppositeKind("lost")).toBe("found");
    expect(oppositeKind("found")).toBe("lost");
  });
});
