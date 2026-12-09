import { NextResponse } from "next/server";
import { RateLimiter } from "@/lib/rate-limit";
import { MINUTE_MS } from "@/lib/time";
import { getRepository, StorageUnavailableError } from "@/server/repo";
import type { Repository } from "@/server/repo/types";

/** Report filing triggers model calls, so it gets the tightest limit. */
export const reportLimiter = new RateLimiter(6, MINUTE_MS);
export const answerLimiter = new RateLimiter(10, MINUTE_MS);
export const actionLimiter = new RateLimiter(30, MINUTE_MS);

/**
 * Client identity for rate limiting. Prefers headers set by the hosting edge
 * (Vercel overwrites these, so clients cannot spoof them).
 */
export function clientKey(request: Request): string {
  const h = request.headers;
  const ip =
    h.get("x-vercel-forwarded-for") ??
    h.get("x-real-ip") ??
    h.get("x-forwarded-for")?.split(",")[0];
  const key = ip?.trim();
  return key === undefined || key === "" ? "anonymous" : key;
}

/** JSON error response that is never cached. */
export function jsonError(status: number, error: string): NextResponse {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

/** 429 response with Retry-After for rate-limited clients. */
export function tooManyRequests(): NextResponse {
  const res = jsonError(429, "Too many requests. Please wait a minute and try again.");
  res.headers.set("Retry-After", "60");
  return res;
}

/**
 * Run a handler with the repository. If the configured database is unreachable, answer
 * 503 with Retry-After instead of accepting writes that would not persist.
 */
export async function withRepository(
  handler: (repo: Repository) => Response | Promise<Response>,
): Promise<Response> {
  let repo: Repository;
  try {
    repo = await getRepository();
  } catch (err) {
    if (!(err instanceof StorageUnavailableError)) throw err;
    const res = jsonError(503, "Storage is temporarily unavailable. Please try again shortly.");
    res.headers.set("Retry-After", "5");
    return res;
  }
  return handler(repo);
}
