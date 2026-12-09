import { MINUTE_MS } from "@/lib/time";
import { errorMessage, log } from "@/server/logger";
import { demoNeedsReset, restoreDemo } from "@/server/demo/reset";
import { seedRepository } from "@/server/demo/seed";
import { FirestoreRepository } from "./firestore";
import { MemoryRepository } from "./memory";
import type { Repository } from "./types";

/** How often a warm instance re-checks that the seeded demo is still usable. */
const DEMO_CHECK_INTERVAL_MS = 10 * MINUTE_MS;

interface Holder {
  repo?: Promise<Repository>;
  checkedAt?: number;
}

/**
 * Kept on globalThis because Next.js bundles route handlers and pages separately;
 * a module-level variable would give each bundle its own in-memory store.
 */
const shared = globalThis as typeof globalThis & { __caseFile?: Holder };
const holder: Holder = (shared.__caseFile ??= {});

/** Thrown when the configured database is unreachable; routes answer 503 so clients retry. */
export class StorageUnavailableError extends Error {
  constructor() {
    super("Storage is temporarily unavailable.");
  }
}

async function initFirestore(): Promise<Repository> {
  try {
    const repo = new FirestoreRepository();
    if (await demoNeedsReset(repo)) await restoreDemo(repo);
    holder.checkedAt = Date.now();
    log.info("repo.ready", { backend: "firestore" });
    return repo;
  } catch (err) {
    // Never fall back to memory here: a write would look saved and then vanish.
    log.error("repo.firestore.unavailable", { error: errorMessage(err) });
    throw new StorageUnavailableError();
  }
}

/** Memory mode is for intentional local or demo runs (DATA_BACKEND unset or "memory"). */
async function init(): Promise<Repository> {
  if (process.env.DATA_BACKEND === "firestore") return initFirestore();
  const repo = new MemoryRepository();
  await seedRepository(repo);
  log.info("repo.ready", { backend: "memory" });
  return repo;
}

async function keepDemoUsable(repo: Repository): Promise<void> {
  const now = Date.now();
  if (now - (holder.checkedAt ?? 0) < DEMO_CHECK_INTERVAL_MS) return;
  holder.checkedAt = now;
  try {
    if (await demoNeedsReset(repo, now)) await restoreDemo(repo, now);
  } catch (err) {
    log.warn("repo.demo.check.failed", { error: errorMessage(err) });
  }
}

/**
 * Shared repository: Firestore when configured (throws StorageUnavailableError if it is
 * unreachable), otherwise a seeded in-memory store.
 */
export async function getRepository(): Promise<Repository> {
  const pending = (holder.repo ??= init());
  let repo: Repository;
  try {
    repo = await pending;
  } catch (err) {
    // Do not cache a failure: the next request retries the database.
    if (holder.repo === pending) holder.repo = undefined;
    throw err;
  }
  if (repo.backend === "firestore") await keepDemoUsable(repo);
  return repo;
}

/** Test hook: replace the repository, or pass null to force a fresh initialisation. */
export function setRepositoryForTests(repo: Repository | null): void {
  holder.repo = repo ? Promise.resolve(repo) : undefined;
  holder.checkedAt = Date.now();
}
