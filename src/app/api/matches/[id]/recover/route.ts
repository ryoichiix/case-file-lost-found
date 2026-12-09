import { recoverInputSchema } from "@/lib/validation";
import {
  answerLimiter,
  clientKey,
  jsonError,
  jsonOk,
  parseIdParam,
  tooManyRequests,
  withRepository,
  type IdContext,
} from "@/server/http";
import { recoverClaim } from "@/server/services/matches";
import { revealContacts, toPublicMatch } from "@/server/services/views";

/**
 * Recover a successful verification whose response never arrived: the claimant presents
 * the claim key their browser generated, and gets the decision and contacts again.
 */
export async function POST(request: Request, ctx: IdContext): Promise<Response> {
  if (!answerLimiter.check(clientKey(request))) return tooManyRequests();
  const id = await parseIdParam(ctx);
  if (!id) return jsonError(400, "Invalid id.");
  const body = recoverInputSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return jsonError(403, "A claim key is required.");
  return withRepository(async (repo) => {
    const result = await recoverClaim(repo, id, body.data.claimKey);
    if (!result.ok) return jsonError(result.status, result.error);
    const match = result.value;
    const [lost, found] = await Promise.all([
      repo.getReport(match.lostId),
      repo.getReport(match.foundId),
    ]);
    return jsonOk({ match: toPublicMatch(match), contacts: revealContacts(match, lost, found) });
  });
}
