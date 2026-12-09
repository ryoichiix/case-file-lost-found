import { jsonOk, withRepository } from "@/server/http";

export const dynamic = "force-dynamic";

/** Liveness check that also reports which storage backend is active (503 if unreachable). */
export function GET(): Promise<Response> {
  return withRepository((repo) => jsonOk({ status: "ok", storage: repo.backend }));
}
