import { NextRequest } from "next/server";
import { verifyAccessToken, JwtPayload } from "./jwt";
import { unauthorized } from "./api-response";

export type AuthenticatedRequest = NextRequest & { user: JwtPayload };

export function extractToken(req: NextRequest): string | null {
  const authHeader = req.headers.get("Authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }
  return null;
}

export function authenticate(
  req: NextRequest
): { user: JwtPayload; error: null } | { user: null; error: ReturnType<typeof unauthorized> } {
  const token = extractToken(req);
  if (!token) {
    return { user: null, error: unauthorized("No token provided") };
  }
  try {
    const user = verifyAccessToken(token);
    return { user, error: null };
  } catch {
    return { user: null, error: unauthorized("Invalid or expired token") };
  }
}
