import { NextResponse } from "next/server";
import { getRepository } from "@/server/repo";

export const dynamic = "force-dynamic";

/** Liveness check that also reports which storage backend is active. */
export async function GET() {
  const repo = await getRepository();
  return NextResponse.json(
    { status: "ok", storage: repo.backend },
    { headers: { "Cache-Control": "no-store" } },
  );
}
