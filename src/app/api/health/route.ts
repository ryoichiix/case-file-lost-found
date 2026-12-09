import { NextResponse } from "next/server";
import { withRepository } from "@/server/http";

export const dynamic = "force-dynamic";

/** Liveness check that also reports which storage backend is active (503 if unreachable). */
export function GET() {
  return withRepository(async (repo) =>
    NextResponse.json(
      { status: "ok", storage: repo.backend },
      { headers: { "Cache-Control": "no-store" } },
    ),
  );
}
