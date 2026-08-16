import { NextRequest } from "next/server";
import { db } from "@/db";
import { users, posts, categories } from "@/db/schema";
import { ok, notFound, serverError, badRequest } from "@/lib/api-response";
import { eq, and, count } from "drizzle-orm";

type Params = { params: Promise<{ username: string }> };

// ─── GET /api/users/:username ─────────────────────────────────────────────────
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const { username } = await params;
    if (!username) return badRequest("Username is required");

    const [user] = await db
      .select({
        id: users.id,
        username: users.username,
        bio: users.bio,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.username, username))
      .limit(1);

    if (!user) return notFound("User not found");

    // Post count
    const [{ total }] = await db
      .select({ total: count() })
      .from(posts)
      .where(and(eq(posts.authorId, user.id), eq(posts.published, true)));

    // Recent posts
    const recentPosts = await db
      .select({
        id: posts.id,
        title: posts.title,
        slug: posts.slug,
        excerpt: posts.excerpt,
        coverImage: posts.coverImage,
        viewCount: posts.viewCount,
        createdAt: posts.createdAt,
        category: {
          id: categories.id,
          name: categories.name,
          slug: categories.slug,
        },
      })
      .from(posts)
      .leftJoin(categories, eq(posts.categoryId, categories.id))
      .where(and(eq(posts.authorId, user.id), eq(posts.published, true)))
      .orderBy(posts.createdAt)
      .limit(5);

    return ok({ ...user, postCount: Number(total), recentPosts });
  } catch (err) {
    console.error("[GET /api/users/:username]", err);
    return serverError();
  }
}
