import { NextRequest } from "next/server";
import { db } from "@/db";
import { refreshTokens } from "@/db/schema";
import { refreshSchema } from "@/lib/validation";
import { authenticate } from "@/lib/auth-middleware";
import { badRequest, ok, serverError } from "@/lib/api-response";
import { eq } from "drizzle-orm";

export async function POST(req: NextRequest) {
  try {
    const auth = authenticate(req);
    if (auth.error) return auth.error;

    const body = await req.json().catch(() => ({}));
    const parsed = refreshSchema.safeParse(body);

    if (parsed.success) {
      // Revoke the specific refresh token
      await db
        .delete(refreshTokens)
        .where(eq(refreshTokens.token, parsed.data.refresh_token));
    } else {
      // Revoke all refresh tokens for this user
      await db
        .delete(refreshTokens)
        .where(eq(refreshTokens.userId, auth.user.sub));
    }

    return ok(null, "Logged out successfully");
  } catch (err) {
    console.error("[POST /api/auth/logout]", err);
    return serverError();
  }
}
