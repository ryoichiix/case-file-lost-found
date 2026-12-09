import {
  Firestore,
  type CollectionReference,
  type FirestoreDataConverter,
} from "@google-cloud/firestore";
import type {
  AgentRun,
  ItemCategory,
  Match,
  CaseNotification,
  Report,
  ReportKind,
} from "@/lib/types";
import { isMatchable } from "@/lib/recovery";
import { federatedAuthClient } from "./gcp-auth";
import {
  BOARD_LIMIT,
  type Decision,
  type DecisionChange,
  type MatchChange,
  type ReportChange,
  type Repository,
  type StoredImage,
} from "./types";

/** Optional per-environment prefix, e.g. "preview_" for isolated test data. */
function collectionPrefix(): string {
  const prefix = process.env.FIRESTORE_COLLECTION_PREFIX ?? "";
  return /^[a-z_]{0,20}$/.test(prefix) ? prefix : "";
}

/**
 * Documents are written only by this repository, using the same TypeScript types they
 * are read back with, so this converter is the single place stored data becomes typed.
 */
function converter<T extends object>(): FirestoreDataConverter<T> {
  return {
    toFirestore: (value) => value,
    fromFirestore: (snapshot) => snapshot.data() as T,
  };
}

function createFirestore(): Firestore {
  const authClient = federatedAuthClient();
  return new Firestore({
    projectId: process.env.GCP_PROJECT_ID,
    ignoreUndefinedProperties: true,
    ...(authClient ? { authClient } : {}),
  });
}

/**
 * Firestore-backed repository. On Vercel it authenticates with keyless Workload Identity
 * Federation; without federation settings it falls back to Application Default Credentials.
 * No key file is involved.
 */
export class FirestoreRepository implements Repository {
  readonly backend = "firestore" as const;
  private readonly db = createFirestore();

  /**
   * A typed, environment-namespaced collection (previews never touch production data).
   * Every read goes through the converter, so the app never handles untyped documents.
   */
  private col<T extends object>(name: string): CollectionReference<T> {
    return this.db.collection(`${collectionPrefix()}${name}`).withConverter(converter<T>());
  }

  private async newest<T extends object>(collection: string): Promise<T[]> {
    const snap = await this.col<T>(collection)
      .orderBy("createdAt", "desc")
      .limit(BOARD_LIMIT)
      .get();
    return snap.docs.map((d) => d.data());
  }
  private async one<T extends object>(collection: string, id: string): Promise<T | null> {
    const doc = await this.col<T>(collection).doc(id).get();
    return doc.data() ?? null;
  }
  private async put(collection: string, id: string, value: object): Promise<void> {
    await this.col(collection).doc(id).set(value);
  }
  private async remove(collection: string, id: string): Promise<void> {
    await this.col(collection).doc(id).delete();
  }
  private async where<T extends { createdAt: string }>(
    collection: string,
    field: string,
    value: string,
  ): Promise<T[]> {
    const snap = await this.col<T>(collection).where(field, "==", value).get();
    return snap.docs.map((d) => d.data()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  listReports(): Promise<Report[]> {
    return this.newest<Report>("reports");
  }
  getReport(id: string): Promise<Report | null> {
    return this.one<Report>("reports", id);
  }
  saveReport(report: Report): Promise<void> {
    return this.put("reports", report.id, report);
  }

  /** Equality filters only, served by Firestore's automatic single-field indexes. */
  async openCandidates(kind: ReportKind, category: ItemCategory): Promise<Report[]> {
    const snap = await this.col<Report>("reports")
      .where("kind", "==", kind)
      .where("attributes.category", "==", category)
      .get();
    return snap.docs.map((d) => d.data()).filter((r) => isMatchable(r.status));
  }

  /** Read-check-write in one transaction, so concurrent report changes cannot be lost. */
  updateReport(id: string, change: ReportChange): Promise<Report | null> {
    return this.db.runTransaction(async (tx) => {
      const ref = this.col<Report>("reports").doc(id);
      const current = (await tx.get(ref)).data();
      const next = current ? change(current) : null;
      if (next) tx.set(ref, next);
      return next;
    });
  }

  listMatches(): Promise<Match[]> {
    return this.newest<Match>("matches");
  }
  getMatch(id: string): Promise<Match | null> {
    return this.one<Match>("matches", id);
  }
  saveMatch(match: Match): Promise<void> {
    return this.put("matches", match.id, match);
  }
  /** One transaction over the match and both reports (Firestore reads before writes). */
  decideMatch(id: string, change: DecisionChange): Promise<Decision | null> {
    return this.db.runTransaction(async (tx) => {
      const matchRef = this.col<Match>("matches").doc(id);
      const match = (await tx.get(matchRef)).data();
      if (!match) return null;
      const reports = this.col<Report>("reports");
      const [lostSnap, foundSnap] = await tx.getAll(
        reports.doc(match.lostId),
        reports.doc(match.foundId),
      );
      const lost = lostSnap?.data();
      const found = foundSnap?.data();
      const next = lost && found ? change({ match, lost, found }) : null;
      if (!next) return null;
      tx.set(matchRef, next.match);
      tx.set(reports.doc(next.lost.id), next.lost);
      tx.set(reports.doc(next.found.id), next.found);
      return next;
    });
  }

  deleteMatch(id: string): Promise<void> {
    return this.remove("matches", id);
  }

  async matchesForReport(reportId: string): Promise<Match[]> {
    const [asLost, asFound] = await Promise.all([
      this.where<Match>("matches", "lostId", reportId),
      this.where<Match>("matches", "foundId", reportId),
    ]);
    return [...asLost, ...asFound].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  /** Read-check-write in one transaction, so concurrent requests cannot overwrite each other. */
  updateMatch(id: string, change: MatchChange): Promise<Match | null> {
    return this.db.runTransaction(async (tx) => {
      const ref = this.col<Match>("matches").doc(id);
      const current = (await tx.get(ref)).data();
      const next = current ? change(current) : null;
      if (next) tx.set(ref, next);
      return next;
    });
  }

  saveRun(run: AgentRun): Promise<void> {
    return this.put("runs", run.id, run);
  }
  runsForReport(reportId: string): Promise<AgentRun[]> {
    return this.where<AgentRun>("runs", "reportId", reportId);
  }
  addNotification(notification: CaseNotification): Promise<void> {
    return this.put("notifications", notification.id, notification);
  }
  notificationsForReport(reportId: string): Promise<CaseNotification[]> {
    return this.where<CaseNotification>("notifications", "reportId", reportId);
  }
  deleteNotification(id: string): Promise<void> {
    return this.remove("notifications", id);
  }
  saveImage(id: string, image: StoredImage): Promise<void> {
    return this.put("images", id, image);
  }
  getImage(id: string): Promise<StoredImage | null> {
    return this.one<StoredImage>("images", id);
  }
}
