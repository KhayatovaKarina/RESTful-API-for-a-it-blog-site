import { NextRequest } from "next/server";
import { db } from "@/db";
import { comments, users, posts } from "@/db/schema";
import { createCommentSchema } from "@/lib/validation";
import { authenticate } from "@/lib/auth-middleware";
import { badRequest, created, notFound, ok, serverError } from "@/lib/api-response";
import { eq, asc } from "drizzle-orm";

type Params = { params: Promise<{ id: string }> };

// ─── GET /api/posts/:id/comments ──────────────────────────────────────────────
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const postId = Number(id);
    if (isNaN(postId)) return badRequest("Invalid post ID");

    const [post] = await db.select({ id: posts.id }).from(posts).where(eq(posts.id, postId)).limit(1);
    if (!post) return notFound("Post not found");

    const rows = await db
      .select({
        id: comments.id,
        content: comments.content,
        parentId: comments.parentId,
        createdAt: comments.createdAt,
        updatedAt: comments.updatedAt,
        author: {
          id: users.id,
          username: users.username,
        },
      })
      .from(comments)
      .leftJoin(users, eq(comments.authorId, users.id))
      .where(eq(comments.postId, postId))
      .orderBy(asc(comments.createdAt));

    return ok(rows);
  } catch (err) {
    console.error("[GET /api/posts/:id/comments]", err);
    return serverError();
  }
}

// ─── POST /api/posts/:id/comments ─────────────────────────────────────────────
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const auth = authenticate(req);
    if (auth.error) return auth.error;

    const { id } = await params;
    const postId = Number(id);
    if (isNaN(postId)) return badRequest("Invalid post ID");

    const [post] = await db.select({ id: posts.id }).from(posts).where(eq(posts.id, postId)).limit(1);
    if (!post) return notFound("Post not found");

    const body = await req.json();
    const parsed = createCommentSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const { content, parent_id } = parsed.data;

    const [comment] = await db
      .insert(comments)
      .values({
        content,
        postId,
        authorId: auth.user.sub,
        parentId: parent_id ?? null,
      })
      .returning();

    return created({ ...comment });
  } catch (err) {
    console.error("[POST /api/posts/:id/comments]", err);
    return serverError();
  }
}
