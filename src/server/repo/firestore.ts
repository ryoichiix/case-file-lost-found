import { Firestore } from "@google-cloud/firestore";
import type { AgentRun, Match, Notification, Report } from "@/lib/types";
import type { Repository, StoredImage } from "./types";

/**
 * Firestore-backed repository. Authenticates with Application Default Credentials
 * (the Cloud Run service account); no key file is involved.
 */
export class FirestoreRepository implements Repository {
  private readonly db = new Firestore({ ignoreUndefinedProperties: true });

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
  saveRun = (run: AgentRun) => this.put("runs", run.id, run);
  runsForReport = (reportId: string) => this.where<AgentRun>("runs", "reportId", reportId);
  addNotification = (n: Notification) => this.put("notifications", n.id, n);
  notificationsForReport = (reportId: string) =>
    this.where<Notification>("notifications", "reportId", reportId);
  saveImage = (id: string, image: StoredImage) => this.put("images", id, image);
  getImage = (id: string) => this.one<StoredImage>("images", id);
}
