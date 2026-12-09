import { describe, expect, it } from "vitest";
import { isContacts, isRecord, parseJson, stringField } from "@/lib/guards";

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
