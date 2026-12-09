import { NextResponse } from "next/server";
import { idSchema } from "@/lib/validation";
import { actionLimiter, clientKey, jsonError, tooManyRequests } from "@/server/http";
import { getRepository } from "@/server/repo";
import { confirmReturn } from "@/server/services/matches";

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!actionLimiter.check(clientKey(request))) return tooManyRequests();
  const id = idSchema.safeParse((await ctx.params).id);
  if (!id.success) return jsonError(400, "Invalid id.");
  const result = await confirmReturn(await getRepository(), id.data);
  if (!result.ok) return jsonError(result.status, result.error);
  return NextResponse.json(
    { status: result.value.status },
    { headers: { "Cache-Control": "no-store" } },
  );
}
