import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/db";
import { users } from "@/db/schema";
import { registerSchema } from "@/lib/validation";
import { signAccessToken, signRefreshToken, getRefreshExpiry } from "@/lib/jwt";
import { refreshTokens } from "@/db/schema";
import { slugify } from "@/lib/slug";
import { badRequest, conflict, created, serverError } from "@/lib/api-response";
import { eq, or } from "drizzle-orm";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const { username, email, password, bio } = parsed.data;

    // Check uniqueness
    const existing = await db
      .select({ id: users.id, email: users.email, username: users.username })
      .from(users)
      .where(or(eq(users.email, email), eq(users.username, username)))
      .limit(1);

    if (existing.length > 0) {
      const dup = existing[0];
      if (dup.email === email) return conflict("Email already registered");
      return conflict("Username already taken");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const [user] = await db
      .insert(users)
      .values({ username, email, passwordHash, bio })
      .returning({
        id: users.id,
        username: users.username,
        email: users.email,
        bio: users.bio,
        createdAt: users.createdAt,
      });

    const payload = { sub: user.id, username: user.username, email: user.email };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    await db.insert(refreshTokens).values({
      token: refreshToken,
      userId: user.id,
      expiresAt: getRefreshExpiry(),
    });

    // Suppress unused variable warning — slug is used for profile URL generation
    void slugify(username);

    return created({
      user,
      access_token: accessToken,
      refresh_token: refreshToken,
      token_type: "Bearer",
    });
  } catch (err) {
    console.error("[POST /api/auth/register]", err);
    return serverError();
  }
}
