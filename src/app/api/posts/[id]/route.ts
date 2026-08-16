import { NextRequest } from "next/server";
import { db } from "@/db";
import { posts, tags, postTags } from "@/db/schema";
import { updatePostSchema } from "@/lib/validation";
import { authenticate } from "@/lib/auth-middleware";
import { slugify } from "@/lib/slug";
import {
  badRequest,
  forbidden,
  noContent,
  notFound,
  ok,
  serverError,
} from "@/lib/api-response";
import { eq, sql } from "drizzle-orm";
import { getPostById } from "../route";

type Params = { params: Promise<{ id: string }> };

// ─── GET /api/posts/:id ───────────────────────────────────────────────────────
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const postId = Number(id);
    if (isNaN(postId)) return badRequest("Invalid post ID");

    const post = await getPostById(postId);
    if (!post) return notFound("Post not found");

    // Increment view count
    await db
      .update(posts)
      .set({ viewCount: sql`${posts.viewCount} + 1` })
      .where(eq(posts.id, postId));

    return ok(post);
  } catch (err) {
    console.error("[GET /api/posts/:id]", err);
    return serverError();
  }
}

// ─── PATCH /api/posts/:id ─────────────────────────────────────────────────────
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const auth = authenticate(req);
    if (auth.error) return auth.error;

    const { id } = await params;
    const postId = Number(id);
    if (isNaN(postId)) return badRequest("Invalid post ID");

    const [existing] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1);
    if (!existing) return notFound("Post not found");
    if (existing.authorId !== auth.user.sub) return forbidden("You can only edit your own posts");

    const body = await req.json();
    const parsed = updatePostSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const { title, content, excerpt, cover_image, published, category_id, tags: tagNames } =
      parsed.data;

    // Build update payload
    const updateData: Partial<typeof posts.$inferInsert> = { updatedAt: new Date() };
    if (title !== undefined) {
      updateData.title = title;
      updateData.slug = slugify(title);
    }
    if (content !== undefined) updateData.content = content;
    if (excerpt !== undefined) updateData.excerpt = excerpt;
    if (cover_image !== undefined) updateData.coverImage = cover_image;
    if (published !== undefined) updateData.published = published;
    if (category_id !== undefined) updateData.categoryId = category_id;

    await db.update(posts).set(updateData).where(eq(posts.id, postId));

    // Update tags if provided
    if (tagNames !== undefined) {
      // Remove all existing tag associations
      await db.delete(postTags).where(eq(postTags.postId, postId));

      for (const tagName of tagNames) {
        const tagSlug = slugify(tagName);
        let [tag] = await db.select().from(tags).where(eq(tags.slug, tagSlug)).limit(1);
        if (!tag) {
          [tag] = await db.insert(tags).values({ name: tagName, slug: tagSlug }).returning();
        }
        await db.insert(postTags).values({ postId, tagId: tag.id }).onConflictDoNothing();
      }
    }

    const updated = await getPostById(postId);
    return ok(updated, "Post updated successfully");
  } catch (err) {
    console.error("[PATCH /api/posts/:id]", err);
    return serverError();
  }
}

// ─── DELETE /api/posts/:id ────────────────────────────────────────────────────
export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const auth = authenticate(req);
    if (auth.error) return auth.error;

    const { id } = await params;
    const postId = Number(id);
    if (isNaN(postId)) return badRequest("Invalid post ID");

    const [existing] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1);
    if (!existing) return notFound("Post not found");
    if (existing.authorId !== auth.user.sub) return forbidden("You can only delete your own posts");

    await db.delete(posts).where(eq(posts.id, postId));
    return noContent();
  } catch (err) {
    console.error("[DELETE /api/posts/:id]", err);
    return serverError();
  }
}
