import { NextRequest } from "next/server";
import { db } from "@/db";
import { comments } from "@/db/schema";
import { updateCommentSchema } from "@/lib/validation";
import { authenticate } from "@/lib/auth-middleware";
import { badRequest, forbidden, noContent, notFound, ok, serverError } from "@/lib/api-response";
import { eq } from "drizzle-orm";

type Params = { params: Promise<{ id: string }> };

// ─── PATCH /api/comments/:id ──────────────────────────────────────────────────
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const auth = authenticate(req);
    if (auth.error) return auth.error;

    const { id } = await params;
    const commentId = Number(id);
    if (isNaN(commentId)) return badRequest("Invalid comment ID");

    const [existing] = await db
      .select()
      .from(comments)
      .where(eq(comments.id, commentId))
      .limit(1);
    if (!existing) return notFound("Comment not found");
    if (existing.authorId !== auth.user.sub) {
      return forbidden("You can only edit your own comments");
    }

    const body = await req.json();
    const parsed = updateCommentSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const [updated] = await db
      .update(comments)
      .set({ content: parsed.data.content, updatedAt: new Date() })
      .where(eq(comments.id, commentId))
      .returning();

    return ok(updated, "Comment updated");
  } catch (err) {
    console.error("[PATCH /api/comments/:id]", err);
    return serverError();
  }
}

// ─── DELETE /api/comments/:id ─────────────────────────────────────────────────
export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const auth = authenticate(req);
    if (auth.error) return auth.error;

    const { id } = await params;
    const commentId = Number(id);
    if (isNaN(commentId)) return badRequest("Invalid comment ID");

    const [existing] = await db
      .select()
      .from(comments)
      .where(eq(comments.id, commentId))
      .limit(1);
    if (!existing) return notFound("Comment not found");
    if (existing.authorId !== auth.user.sub) {
      return forbidden("You can only delete your own comments");
    }

    await db.delete(comments).where(eq(comments.id, commentId));
    return noContent();
  } catch (err) {
    console.error("[DELETE /api/comments/:id]", err);
    return serverError();
  }
}
