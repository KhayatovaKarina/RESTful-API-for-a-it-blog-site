import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/db";
import { users, refreshTokens } from "@/db/schema";
import { loginSchema } from "@/lib/validation";
import { signAccessToken, signRefreshToken, getRefreshExpiry } from "@/lib/jwt";
import { badRequest, ok, serverError, unauthorized } from "@/lib/api-response";
import { eq } from "drizzle-orm";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const { email, password } = parsed.data;

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) return unauthorized("Invalid credentials");
    if (!user.isActive) return unauthorized("Account is deactivated");

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return unauthorized("Invalid credentials");

    const payload = { sub: user.id, username: user.username, email: user.email };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    await db.insert(refreshTokens).values({
      token: refreshToken,
      userId: user.id,
      expiresAt: getRefreshExpiry(),
    });

    return ok({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        bio: user.bio,
        createdAt: user.createdAt,
      },
      access_token: accessToken,
      refresh_token: refreshToken,
      token_type: "Bearer",
    });
  } catch (err) {
    console.error("[POST /api/auth/login]", err);
    return serverError();
  }
}
