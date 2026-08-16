import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/db";
import { users } from "@/db/schema";
import { updateProfileSchema } from "@/lib/validation";
import { authenticate } from "@/lib/auth-middleware";
import { badRequest, notFound, ok, serverError, unauthorized } from "@/lib/api-response";
import { eq } from "drizzle-orm";

// ─── GET /api/profile ─────────────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  try {
    const auth = authenticate(req);
    if (auth.error) return auth.error;

    const [user] = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        bio: users.bio,
        isActive: users.isActive,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users)
      .where(eq(users.id, auth.user.sub))
      .limit(1);

    if (!user) return notFound("User not found");
    return ok(user);
  } catch (err) {
    console.error("[GET /api/profile]", err);
    return serverError();
  }
}

// ─── PATCH /api/profile ───────────────────────────────────────────────────────
export async function PATCH(req: NextRequest) {
  try {
    const auth = authenticate(req);
    if (auth.error) return auth.error;

    const body = await req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const { username, bio, currentPassword, newPassword } = parsed.data;

    const [user] = await db.select().from(users).where(eq(users.id, auth.user.sub)).limit(1);
    if (!user) return notFound("User not found");

    const updateData: Partial<typeof users.$inferInsert> = { updatedAt: new Date() };
    if (username) updateData.username = username;
    if (bio !== undefined) updateData.bio = bio;

    // Password change
    if (newPassword) {
      if (!currentPassword) {
        return badRequest("Current password is required to set a new password");
      }
      const valid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!valid) return unauthorized("Current password is incorrect");
      updateData.passwordHash = await bcrypt.hash(newPassword, 12);
    }

    const [updated] = await db
      .update(users)
      .set(updateData)
      .where(eq(users.id, auth.user.sub))
      .returning({
        id: users.id,
        username: users.username,
        email: users.email,
        bio: users.bio,
        updatedAt: users.updatedAt,
      });

    return ok(updated, "Profile updated");
  } catch (err) {
    console.error("[PATCH /api/profile]", err);
    return serverError();
  }
}
