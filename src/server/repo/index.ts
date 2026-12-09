import { errorMessage, log } from "@/server/logger";
import { demoNeedsReset, restoreDemo, seedRepository } from "@/server/seed";
import { FirestoreRepository } from "./firestore";
import { MemoryRepository } from "./memory";
import type { Repository } from "./types";

/** How often a warm instance re-checks that the seeded demo is still usable. */
const DEMO_CHECK_INTERVAL_MS = 10 * 60_000;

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

async function init(): Promise<Repository> {
  if (process.env.DATA_BACKEND === "firestore") {
    try {
      const repo = new FirestoreRepository();
      if (await demoNeedsReset(repo)) await restoreDemo(repo);
      holder.checkedAt = Date.now();
      log.info("repo.ready", { backend: "firestore" });
      return repo;
    } catch (err) {
      // Not cached: the next request retries Firestore instead of staying on memory.
      log.error("repo.firestore.unavailable", { error: errorMessage(err) });
      holder.repo = undefined;
    }
  }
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

/** Shared repository: Firestore when configured, otherwise a seeded in-memory store. */
export async function getRepository(): Promise<Repository> {
  const pending = (holder.repo ??= init());
  const repo = await pending;
  if (repo.backend === "firestore") await keepDemoUsable(repo);
  return repo;
}

/** Test hook: replace the repository with a fresh one. */
export function setRepositoryForTests(repo: Repository): void {
  holder.repo = Promise.resolve(repo);
  holder.checkedAt = Date.now();
}
