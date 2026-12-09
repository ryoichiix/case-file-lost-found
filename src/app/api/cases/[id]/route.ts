import { NextResponse } from "next/server";
import { idSchema } from "@/lib/validation";
import { jsonError, withRepository } from "@/server/http";
import { getCaseView } from "@/server/services/cases";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const parsed = idSchema.safeParse((await ctx.params).id);
  if (!parsed.success) return jsonError(400, "Invalid id.");
  return withRepository(async (repo) => {
    const view = await getCaseView(repo, parsed.data);
    if (!view) return jsonError(404, "Case not found.");
    return NextResponse.json(view, { headers: { "Cache-Control": "no-store" } });
  });
}
