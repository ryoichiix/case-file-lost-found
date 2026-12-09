import { NextResponse } from "next/server";
import { answersInputSchema, idSchema } from "@/lib/validation";
import { answerLimiter, clientKey, jsonError, tooManyRequests } from "@/server/http";
import { getRepository } from "@/server/repo";
import { submitAnswers } from "@/server/services/matches";
import { revealContacts } from "@/server/services/views";

/** Agent runs make several model calls; allow up to a minute on serverless hosts. */
export const maxDuration = 60;

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!answerLimiter.check(clientKey(request))) return tooManyRequests();
  const id = idSchema.safeParse((await ctx.params).id);
  if (!id.success) return jsonError(400, "Invalid id.");
  const body = answersInputSchema.safeParse(await request.json().catch(() => null));
  if (!body.success)
    return jsonError(400, "Provide between 1 and 5 answers of up to 200 characters.");
  const repo = await getRepository();
  const result = await submitAnswers(repo, id.data, body.data.answers);
  if (!result.ok) return jsonError(result.status, result.error);
  const [lost, found] = await Promise.all([
    repo.getReport(result.value.lostId),
    repo.getReport(result.value.foundId),
  ]);
  return NextResponse.json(
    { match: result.value, contacts: revealContacts(result.value, lost, found) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
