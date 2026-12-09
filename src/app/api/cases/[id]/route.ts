import { NextResponse } from "next/server";
import { idSchema } from "@/lib/validation";
import { jsonError } from "@/server/http";
import { getRepository } from "@/server/repo";
import { getCaseView } from "@/server/services/cases";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const parsed = idSchema.safeParse((await ctx.params).id);
  if (!parsed.success) return jsonError(400, "Invalid id.");
  const view = await getCaseView(await getRepository(), parsed.data);
  if (!view) return jsonError(404, "Case not found.");
  return NextResponse.json(view, { headers: { "Cache-Control": "no-store" } });
}
