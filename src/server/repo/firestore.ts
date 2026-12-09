import { Firestore } from "@google-cloud/firestore";
import type { AgentRun, Match, Notification, Report } from "@/lib/types";
import { federatedAuthClient } from "./gcp-auth";
import type { Repository, StoredImage } from "./types";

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

  private async all<T>(collection: string): Promise<T[]> {
    const snap = await this.db.collection(collection).orderBy("createdAt", "desc").limit(200).get();
    return snap.docs.map((d) => d.data() as T);
  }
  private async one<T>(collection: string, id: string): Promise<T | null> {
    const doc = await this.db.collection(collection).doc(id).get();
    return doc.exists ? (doc.data() as T) : null;
  }
  private async put(collection: string, id: string, value: object): Promise<void> {
    await this.db.collection(collection).doc(id).set(value);
  }
  private async where<T>(collection: string, field: string, value: string): Promise<T[]> {
    const snap = await this.db.collection(collection).where(field, "==", value).limit(50).get();
    return snap.docs
      .map((d) => d.data() as T & { createdAt: string })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  listReports = () => this.all<Report>("reports");
  getReport = (id: string) => this.one<Report>("reports", id);
  saveReport = (r: Report) => this.put("reports", r.id, r);
  listMatches = () => this.all<Match>("matches");
  getMatch = (id: string) => this.one<Match>("matches", id);
  saveMatch = (m: Match) => this.put("matches", m.id, m);
  reserveAttempt = (matchId: string) =>
    this.db.runTransaction(async (tx) => {
      const ref = this.db.collection("matches").doc(matchId);
      const m = (await tx.get(ref)).data() as Match | undefined;
      if (!m || m.status !== "verifying" || m.attemptsUsed >= m.maxAttempts) return null;
      const updated = { ...m, attemptsUsed: m.attemptsUsed + 1 };
      tx.set(ref, updated);
      return updated;
    });
  deleteMatch = async (id: string) => void (await this.db.collection("matches").doc(id).delete());
  deleteNotification = async (id: string) =>
    void (await this.db.collection("notifications").doc(id).delete());
  saveRun = (run: AgentRun) => this.put("runs", run.id, run);
  runsForReport = (reportId: string) => this.where<AgentRun>("runs", "reportId", reportId);
  addNotification = (n: Notification) => this.put("notifications", n.id, n);
  notificationsForReport = (reportId: string) =>
    this.where<Notification>("notifications", "reportId", reportId);
  saveImage = (id: string, image: StoredImage) => this.put("images", id, image);
  getImage = (id: string) => this.one<StoredImage>("images", id);
}
