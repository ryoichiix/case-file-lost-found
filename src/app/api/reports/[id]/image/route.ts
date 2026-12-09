import { jsonError, parseIdParam, withRepository, type IdContext } from "@/server/http";

/** Stored photos are immutable (re-encoded WebP, metadata stripped), so cache them for a day. */
const IMAGE_CACHE = "public, max-age=86400, immutable";

/** Serve a report's stored photo. */
export async function GET(_request: Request, ctx: IdContext): Promise<Response> {
  const id = await parseIdParam(ctx);
  if (!id) return jsonError(400, "Invalid id.");
  return withRepository(async (repo) => {
    const image = await repo.getImage(id);
    if (!image) return jsonError(404, "Image not found.");
    return new Response(Buffer.from(image.base64, "base64"), {
      headers: {
        "Content-Type": image.mimeType,
        "Cache-Control": IMAGE_CACHE,
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}
