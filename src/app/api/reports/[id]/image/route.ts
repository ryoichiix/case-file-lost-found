import { idSchema } from "@/lib/validation";
import { jsonError } from "@/server/http";
import { getRepository } from "@/server/repo";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const parsed = idSchema.safeParse((await ctx.params).id);
  if (!parsed.success) return jsonError(400, "Invalid id.");
  const image = await (await getRepository()).getImage(parsed.data);
  if (!image) return jsonError(404, "Image not found.");
  return new Response(Buffer.from(image.base64, "base64"), {
    headers: {
      "Content-Type": image.mimeType,
      "Cache-Control": "public, max-age=86400, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
