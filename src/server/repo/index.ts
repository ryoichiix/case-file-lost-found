import { errorMessage, log } from "@/server/logger";
import { seedRepository } from "@/server/seed";
import { FirestoreRepository } from "./firestore";
import { MemoryRepository } from "./memory";
import type { Repository } from "./types";

let ready: Promise<Repository> | null = null;

async function init(): Promise<Repository> {
  if (process.env.DATA_BACKEND === "firestore") {
    try {
      const repo = new FirestoreRepository();
      const existing = await repo.getReport("case-f-wallet");
      if (!existing) await seedRepository(repo);
      log.info("repo.ready", { backend: "firestore" });
      return repo;
    } catch (err) {
      log.error("repo.firestore.unavailable", { error: errorMessage(err) });
    }
  }
  const repo = new MemoryRepository();
  await seedRepository(repo);
  log.info("repo.ready", { backend: "memory" });
  return repo;
}

/** Shared repository: Firestore when configured, otherwise a seeded in-memory store. */
export function getRepository(): Promise<Repository> {
  ready ??= init();
  return ready;
}

/** Test hook: replace the repository with a fresh one. */
export function setRepositoryForTests(repo: Repository): void {
  ready = Promise.resolve(repo);
}
