import { returnInputSchema } from "@/lib/validation";
import {
  actionLimiter,
  clientKey,
  jsonError,
  jsonOk,
  parseIdParam,
  tooManyRequests,
  withRepository,
  type IdContext,
} from "@/server/http";
import { confirmReturn } from "@/server/services/matches";

const NOT_A_PARTICIPANT = "Only the owner, the finder or the verified claimant can confirm.";

/** Confirm the item was returned; the caller must present a participant key. */
export async function POST(request: Request, ctx: IdContext): Promise<Response> {
  if (!actionLimiter.check(clientKey(request))) return tooManyRequests();
  const id = await parseIdParam(ctx);
  if (!id) return jsonError(400, "Invalid id.");
  const body = returnInputSchema.safeParse(await request.json().catch(() => null));
  // No well-formed key means no proof of participation, so this is a 403, not a 400.
  if (!body.success) return jsonError(403, NOT_A_PARTICIPANT);
  return withRepository(async (repo) => {
    const result = await confirmReturn(repo, id, body.data.keys);
    return result.ok
      ? jsonOk({ status: result.value.status })
      : jsonError(result.status, result.error);
  });
}
