import { db } from "@/db";
import { tags, postTags } from "@/db/schema";
import { ok, serverError } from "@/lib/api-response";
import { eq, count } from "drizzle-orm";

// ─── GET /api/tags ─────────────────────────────────────────────────────────────
export async function GET() {
  try {
    const rows = await db
      .select({
        id: tags.id,
        name: tags.name,
        slug: tags.slug,
        postCount: count(postTags.postId),
      })
      .from(tags)
      .leftJoin(postTags, eq(tags.id, postTags.tagId))
      .groupBy(tags.id)
      .orderBy(tags.name);

    return ok(rows);
  } catch (err) {
    console.error("[GET /api/tags]", err);
    return serverError();
  }
}
