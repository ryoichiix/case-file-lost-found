import { NextResponse } from "next/server";
import { answersInputSchema, idSchema } from "@/lib/validation";
import {
  answerLimiter,
  clientKey,
  jsonError,
  tooManyRequests,
  withRepository,
} from "@/server/http";
import { submitAnswers } from "@/server/services/matches";
import { revealContacts, toPublicMatch } from "@/server/services/views";

/** Grading makes a model call; allow up to a minute on serverless hosts. */
export const maxDuration = 60;

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!answerLimiter.check(clientKey(request))) return tooManyRequests();
  const id = idSchema.safeParse((await ctx.params).id);
  if (!id.success) return jsonError(400, "Invalid id.");
  const body = answersInputSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return jsonError(400, "Provide between 1 and 5 answers of up to 200 characters.");
  }
  return withRepository(async (repo) => {
    const result = await submitAnswers(repo, id.data, body.data.answers);
    if (!result.ok) return jsonError(result.status, result.error);
    const { match, claimKey } = result.value;
    const [lost, found] = await Promise.all([
      repo.getReport(match.lostId),
      repo.getReport(match.foundId),
    ]);
    // Contacts and the claim key go only to the claimant whose answers just passed.
    const contacts = claimKey ? revealContacts(match, lost, found) : null;
    return NextResponse.json(
      { match: toPublicMatch(match), contacts, claimKey },
      { headers: { "Cache-Control": "no-store" } },
    );
  });
}
