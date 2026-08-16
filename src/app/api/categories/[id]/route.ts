import { NextRequest } from "next/server";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { updateCategorySchema } from "@/lib/validation";
import { authenticate } from "@/lib/auth-middleware";
import { slugify } from "@/lib/slug";
import { badRequest, noContent, notFound, ok, serverError } from "@/lib/api-response";
import { eq } from "drizzle-orm";

type Params = { params: Promise<{ id: string }> };

// ─── GET /api/categories/:id ──────────────────────────────────────────────────
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const catId = Number(id);
    if (isNaN(catId)) return badRequest("Invalid category ID");

    const [cat] = await db.select().from(categories).where(eq(categories.id, catId)).limit(1);
    if (!cat) return notFound("Category not found");

    return ok(cat);
  } catch (err) {
    console.error("[GET /api/categories/:id]", err);
    return serverError();
  }
}

// ─── PATCH /api/categories/:id ────────────────────────────────────────────────
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const auth = authenticate(req);
    if (auth.error) return auth.error;

    const { id } = await params;
    const catId = Number(id);
    if (isNaN(catId)) return badRequest("Invalid category ID");

    const body = await req.json();
    const parsed = updateCategorySchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const [existing] = await db
      .select()
      .from(categories)
      .where(eq(categories.id, catId))
      .limit(1);
    if (!existing) return notFound("Category not found");

    const updateData: Partial<typeof categories.$inferInsert> = {};
    if (parsed.data.name) {
      updateData.name = parsed.data.name;
      updateData.slug = slugify(parsed.data.name);
    }
    if (parsed.data.description !== undefined) {
      updateData.description = parsed.data.description;
    }

    const [updated] = await db
      .update(categories)
      .set(updateData)
      .where(eq(categories.id, catId))
      .returning();

    return ok(updated, "Category updated");
  } catch (err) {
    console.error("[PATCH /api/categories/:id]", err);
    return serverError();
  }
}

// ─── DELETE /api/categories/:id ───────────────────────────────────────────────
export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const auth = authenticate(req);
    if (auth.error) return auth.error;

    const { id } = await params;
    const catId = Number(id);
    if (isNaN(catId)) return badRequest("Invalid category ID");

    const [existing] = await db
      .select()
      .from(categories)
      .where(eq(categories.id, catId))
      .limit(1);
    if (!existing) return notFound("Category not found");

    await db.delete(categories).where(eq(categories.id, catId));
    return noContent();
  } catch (err) {
    console.error("[DELETE /api/categories/:id]", err);
    return serverError();
  }
}
