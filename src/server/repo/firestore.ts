import { Firestore } from "@google-cloud/firestore";
import type { AgentRun, ItemCategory, Match, Notification, Report, ReportKind } from "@/lib/types";
import { federatedAuthClient } from "./gcp-auth";
import { BOARD_LIMIT, type MatchChange, type Repository, type StoredImage } from "./types";

/** Optional per-environment prefix, e.g. "preview_" for isolated test data. */
function collectionPrefix(): string {
  const prefix = process.env.FIRESTORE_COLLECTION_PREFIX ?? "";
  return /^[a-z_]{0,20}$/.test(prefix) ? prefix : "";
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

  /** Collections are namespaced per environment, so previews never touch production data. */
  private col(name: string) {
    return this.db.collection(`${collectionPrefix()}${name}`);
  }

  private async newest<T>(collection: string): Promise<T[]> {
    const snap = await this.col(collection).orderBy("createdAt", "desc").limit(BOARD_LIMIT).get();
    return snap.docs.map((d) => d.data() as T);
  }
  private async one<T>(collection: string, id: string): Promise<T | null> {
    const doc = await this.col(collection).doc(id).get();
    return doc.exists ? (doc.data() as T) : null;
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
    const snap = await this.col(collection).where(field, "==", value).get();
    return snap.docs
      .map((d) => d.data() as T)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  listReports = () => this.newest<Report>("reports");
  getReport = (id: string) => this.one<Report>("reports", id);
  saveReport = (r: Report) => this.put("reports", r.id, r);

  /** Equality filters only, served by Firestore's automatic single-field indexes. */
  async openCandidates(kind: ReportKind, category: ItemCategory): Promise<Report[]> {
    const snap = await this.col("reports")
      .where("kind", "==", kind)
      .where("attributes.category", "==", category)
      .get();
    return snap.docs.map((d) => d.data() as Report).filter((r) => r.status !== "returned");
  }

  listMatches = () => this.newest<Match>("matches");
  getMatch = (id: string) => this.one<Match>("matches", id);
  saveMatch = (m: Match) => this.put("matches", m.id, m);
  deleteMatch = (id: string) => this.remove("matches", id);

  async matchesForReport(reportId: string): Promise<Match[]> {
    const [asLost, asFound] = await Promise.all([
      this.where<Match>("matches", "lostId", reportId),
      this.where<Match>("matches", "foundId", reportId),
    ]);
    return [...asLost, ...asFound].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  /** Read-check-write in one transaction, so concurrent requests cannot overwrite each other. */
  updateMatch = (id: string, change: MatchChange) =>
    this.db.runTransaction(async (tx) => {
      const ref = this.col("matches").doc(id);
      const current = (await tx.get(ref)).data() as Match | undefined;
      const next = current ? change(current) : null;
      if (next) tx.set(ref, next);
      return next;
    });

  saveRun = (run: AgentRun) => this.put("runs", run.id, run);
  runsForReport = (reportId: string) => this.where<AgentRun>("runs", "reportId", reportId);
  addNotification = (n: Notification) => this.put("notifications", n.id, n);
  notificationsForReport = (reportId: string) =>
    this.where<Notification>("notifications", "reportId", reportId);
  deleteNotification = (id: string) => this.remove("notifications", id);
  saveImage = (id: string, image: StoredImage) => this.put("images", id, image);
  getImage = (id: string) => this.one<StoredImage>("images", id);
}
