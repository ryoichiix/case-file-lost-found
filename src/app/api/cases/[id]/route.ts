import { jsonError, jsonOk, parseIdParam, withRepository, type IdContext } from "@/server/http";
import { getCaseView } from "@/server/services/cases";

/** Everything the case-file page shows for one report, with secrets removed. */
export async function GET(_request: Request, ctx: IdContext): Promise<Response> {
  const id = await parseIdParam(ctx);
  if (!id) return jsonError(400, "Invalid id.");
  return withRepository(async (repo) => {
    const view = await getCaseView(repo, id);
    return view ? jsonOk(view) : jsonError(404, "Case not found.");
  });
}
