import { NextRequest } from "next/server";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { createCategorySchema } from "@/lib/validation";
import { authenticate } from "@/lib/auth-middleware";
import { slugify } from "@/lib/slug";
import { badRequest, conflict, created, ok, serverError } from "@/lib/api-response";
import { eq } from "drizzle-orm";

// ─── GET /api/categories ──────────────────────────────────────────────────────
export async function GET() {
  try {
    const all = await db
      .select()
      .from(categories)
      .orderBy(categories.name);
    return ok(all);
  } catch (err) {
    console.error("[GET /api/categories]", err);
    return serverError();
  }
}

// ─── POST /api/categories ─────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const auth = authenticate(req);
    if (auth.error) return auth.error;

    const body = await req.json();
    const parsed = createCategorySchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const { name, description } = parsed.data;
    const slug = slugify(name);

    const existing = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, slug))
      .limit(1);

    if (existing.length > 0) return conflict("Category already exists");

    const [category] = await db
      .insert(categories)
      .values({ name, slug, description })
      .returning();

    return created(category);
  } catch (err) {
    console.error("[POST /api/categories]", err);
    return serverError();
  }
}
