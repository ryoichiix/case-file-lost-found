import type { Contacts } from "@/lib/types";

/** Runtime guards for JSON that crosses a trust boundary (network, web storage). */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** A string property of untyped JSON, or null when it is missing or not a string. */
export function stringField(value: unknown, key: string): string | null {
  if (!isRecord(value)) return null;
  const field = value[key];
  return typeof field === "string" ? field : null;
}

/** True for an { owner, finder } pair of strings. */
export function isContacts(value: unknown): value is Contacts {
  return stringField(value, "owner") !== null && stringField(value, "finder") !== null;
}

/** Parse JSON text without throwing; malformed input yields null. */
export function parseJson(text: string | null): unknown {
  if (text === null) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}
