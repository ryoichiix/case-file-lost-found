import { idSchema } from "@/lib/validation";
import { jsonError, withRepository } from "@/server/http";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const parsed = idSchema.safeParse((await ctx.params).id);
  if (!parsed.success) return jsonError(400, "Invalid id.");
  return withRepository(async (repo) => {
    const image = await repo.getImage(parsed.data);
    if (!image) return jsonError(404, "Image not found.");
    return new Response(Buffer.from(image.base64, "base64"), {
      headers: {
        "Content-Type": image.mimeType,
        "Cache-Control": "public, max-age=86400, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}
