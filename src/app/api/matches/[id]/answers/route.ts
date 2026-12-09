import { LIMITS } from "@/lib/limits";
import { answersInputSchema } from "@/lib/validation";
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
import { submitAnswers } from "@/server/services/matches";
import { revealContacts, toPublicMatch } from "@/server/services/views";

/** Grading makes a model call; allow up to a minute on serverless hosts. */
export const maxDuration = 60;

const INVALID_ANSWERS = `Provide between 1 and ${LIMITS.answersPerClaim.max} answers of up to ${LIMITS.answer.max} characters.`;

/** Grade a claimant's ownership answers; contacts go only to a claimant who passes. */
export async function POST(request: Request, ctx: IdContext): Promise<Response> {
  if (!answerLimiter.check(clientKey(request))) return tooManyRequests();
  const id = await parseIdParam(ctx);
  if (!id) return jsonError(400, "Invalid id.");
  const body = answersInputSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return jsonError(400, INVALID_ANSWERS);
  return withRepository(async (repo) => {
    const result = await submitAnswers(repo, id, body.data.answers);
    if (!result.ok) return jsonError(result.status, result.error);
    const { match, claimKey } = result.value;
    const [lost, found] = await Promise.all([
      repo.getReport(match.lostId),
      repo.getReport(match.foundId),
    ]);
    const contacts = claimKey ? revealContacts(match, lost, found) : null;
    return jsonOk({ match: toPublicMatch(match), contacts, claimKey });
  });
}
