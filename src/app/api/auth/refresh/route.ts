import { NextRequest } from "next/server";
import { db } from "@/db";
import { refreshTokens, users } from "@/db/schema";
import { refreshSchema } from "@/lib/validation";
import { verifyRefreshToken, signAccessToken, signRefreshToken, getRefreshExpiry } from "@/lib/jwt";
import { badRequest, ok, serverError, unauthorized } from "@/lib/api-response";
import { eq, and, gt } from "drizzle-orm";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = refreshSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const { refresh_token } = parsed.data;

    // Verify JWT signature first
    let payload;
    try {
      payload = verifyRefreshToken(refresh_token);
    } catch {
      return unauthorized("Invalid or expired refresh token");
    }

    // Validate token exists in DB and not expired
    const [stored] = await db
      .select()
      .from(refreshTokens)
      .where(
        and(
          eq(refreshTokens.token, refresh_token),
          eq(refreshTokens.userId, payload.sub),
          gt(refreshTokens.expiresAt, new Date())
        )
      )
      .limit(1);

    if (!stored) return unauthorized("Refresh token revoked or expired");

    // Fetch current user
    const [user] = await db
      .select({ id: users.id, username: users.username, email: users.email, isActive: users.isActive })
      .from(users)
      .where(eq(users.id, payload.sub))
      .limit(1);

    if (!user || !user.isActive) return unauthorized("Account not found or deactivated");

    // Rotate: delete old token, issue new pair
    await db.delete(refreshTokens).where(eq(refreshTokens.id, stored.id));

    const newPayload = { sub: user.id, username: user.username, email: user.email };
    const accessToken = signAccessToken(newPayload);
    const newRefreshToken = signRefreshToken(newPayload);

    await db.insert(refreshTokens).values({
      token: newRefreshToken,
      userId: user.id,
      expiresAt: getRefreshExpiry(),
    });

    return ok({
      access_token: accessToken,
      refresh_token: newRefreshToken,
      token_type: "Bearer",
    });
  } catch (err) {
    console.error("[POST /api/auth/refresh]", err);
    return serverError();
  }
}
