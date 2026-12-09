import { randomBytes } from "node:crypto";
import { vi } from "vitest";
import { POST as postAnswers } from "@/app/api/matches/[id]/answers/route";
import { POST as postReturn } from "@/app/api/matches/[id]/return/route";
import { GET as getCaseRoute } from "@/app/api/cases/[id]/route";
import { readNdjson } from "@/lib/ndjson";
import { isProgressEvent, type ProgressEvent } from "@/lib/progress";
import { seedRepository } from "@/server/demo/seed";
import { setRepositoryForTests } from "@/server/repo";
import { MemoryRepository } from "@/server/repo/memory";
import { fake } from "./fakeGemini";

/** A structured-output response from the fake model. */
export const json = (value: unknown) => ({
  text: JSON.stringify(value),
  functionCalls: undefined,
  candidates: [],
});

/** A function-calling response from the fake model. */
export const call = (name: string, args: Record<string, unknown> = {}) => ({
  text: undefined,
  functionCalls: [{ id: name, name, args }],
  candidates: [{ content: { role: "model", parts: [{ functionCall: { name, args } }] } }],
});

export const PASS = json({ pass: true, confidence: 0.92, rationale: "Specific match." });
export const FAIL = json({ pass: false, confidence: 0.1, rationale: "No." });
export const RIGHT = ["A Hyderabad metro smart card", "A photo of my golden retriever"];

export const params = (id: string) => ({ params: Promise.resolve({ id }) });

/** Each request gets its own client address so rate limits never interfere between tests. */
let ip = 0;
export const nextIp = () => `10.0.${Math.floor(++ip / 250)}.${ip % 250}`;

export function reportForm(fields: Record<string, string>): Request {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  return new Request("http://test/api/reports", {
    method: "POST",
    body: form,
    headers: { "x-forwarded-for": nextIp() },
  });
}

/** Events of one type, narrowed to that member of the union. */
export function ofType<T extends ProgressEvent["type"]>(all: ProgressEvent[], type: T) {
  return all.filter((e): e is Extract<ProgressEvent, { type: T }> => e.type === type);
}

/** Collect the NDJSON progress events of a report response. */
export async function events(res: Response): Promise<ProgressEvent[]> {
  const out: ProgressEvent[] = [];
  if (!res.body) return out;
  await readNdjson(res.body, (line) => {
    if (isProgressEvent(line)) out.push(line);
  });
  return out;
}

export const foundPhone = {
  kind: "found",
  title: "Samsung phone in green cover",
  description: "Black Samsung Galaxy phone in a green silicone cover found under a seat.",
  placeId: "gachibowli-stadium",
  occurredAt: new Date().toISOString(),
  hiddenDetails: "Lock screen shows a beach at sunset",
  contact: "finder desk",
};

export const intake = {
  category: "phone",
  colours: ["green", "black"],
  brand: "Samsung",
  distinguishingMarks: [],
  condition: "good",
  summary: "Samsung phone in green cover",
  altText: "A phone",
};

/** Parse a JSON response body for assertions (tests treat it as untyped data). */
export async function body(res: Response | Promise<Response>): Promise<Record<string, unknown>> {
  return (await (await res).json()) as Record<string, unknown>;
}

/** Case view as untyped JSON for assertions. */
export async function caseJson(id: string): Promise<CaseJson> {
  return (await (await getCase(id)).json()) as CaseJson;
}

interface CaseJson {
  report: { status: string; timeline: { status: string }[] };
  matches: { match: { id: string; status: string; attemptsUsed: number; questions: string[] } }[];
  notifications: { message: string }[];
}

export function getCase(id: string): Promise<Response> {
  return getCaseRoute(new Request("http://t"), params(id));
}

/** A fresh claimant credential, as a browser would generate it. */
export const newKey = (): string => randomBytes(24).toString("base64url");

export function answer(
  matchId: string,
  answers: string[],
  claimKey: string = newKey(),
): Promise<Response> {
  return postAnswers(
    new Request("http://t", {
      method: "POST",
      body: JSON.stringify({ answers, claimKey }),
      headers: { "x-forwarded-for": nextIp() },
    }),
    params(matchId),
  );
}

export function confirm(matchId: string, keys: string[] | null): Promise<Response> {
  return postReturn(
    new Request("http://t", {
      method: "POST",
      body: keys ? JSON.stringify({ keys }) : null,
      headers: { "x-forwarded-for": nextIp() },
    }),
    params(matchId),
  );
}

/** Fresh seeded in-memory store and a reset fake model before every test. */
export async function resetWorld(): Promise<void> {
  fake.enabled = true;
  fake.generateContent.mockReset();
  fake.embedContent.mockReset().mockRejectedValue(new Error("embeddings offline"));
  const repo = new MemoryRepository();
  await seedRepository(repo);
  setRepositoryForTests(repo);
  vi.clearAllTimers();
}
