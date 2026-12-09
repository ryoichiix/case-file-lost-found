import { NextResponse } from "next/server";
import { idSchema, returnInputSchema } from "@/lib/validation";
import {
  actionLimiter,
  clientKey,
  jsonError,
  tooManyRequests,
  withRepository,
} from "@/server/http";
import { confirmReturn } from "@/server/services/matches";

/** Confirm the item was returned. The caller must present the owner's, finder's or claimant's key. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!actionLimiter.check(clientKey(request))) return tooManyRequests();
  const id = idSchema.safeParse((await ctx.params).id);
  if (!id.success) return jsonError(400, "Invalid id.");
  const body = returnInputSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return jsonError(403, "Only the owner or the finder can confirm the return.");
  return withRepository(async (repo) => {
    const result = await confirmReturn(repo, id.data, body.data.keys);
    if (!result.ok) return jsonError(result.status, result.error);
    return NextResponse.json(
      { status: result.value.status },
      { headers: { "Cache-Control": "no-store" } },
    );
  });
}
