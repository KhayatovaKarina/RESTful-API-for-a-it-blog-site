import { NextRequest } from "next/server";
import { db } from "@/db";
import { posts, tags, postTags, categories, users } from "@/db/schema";
import { createPostSchema, postQuerySchema } from "@/lib/validation";
import { authenticate } from "@/lib/auth-middleware";
import { slugify, uniqueSlug } from "@/lib/slug";
import {
  badRequest,
  created,
  paginated,
  serverError,
} from "@/lib/api-response";
import {
  eq,
  ilike,
  and,
  desc,
  asc,
  count,
  sql,
  inArray,
} from "drizzle-orm";

// ─── GET /api/posts ───────────────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const parsed = postQuerySchema.safeParse(Object.fromEntries(searchParams));
    if (!parsed.success) {
      return badRequest("Invalid query parameters", parsed.error.flatten().fieldErrors);
    }

    const { page, limit, search, category, tag, author, published, sort } = parsed.data;
    const offset = (page - 1) * limit;

    // Build WHERE conditions
    const conditions = [];

    // By default only show published posts; admin can request all
    if (published === "true") {
      conditions.push(eq(posts.published, true));
    } else if (published === "false") {
      conditions.push(eq(posts.published, false));
    } else {
      conditions.push(eq(posts.published, true));
    }

    if (search) {
      conditions.push(
        sql`(${posts.title} ILIKE ${"%" + search + "%"} OR ${posts.content} ILIKE ${"%" + search + "%"})`
      );
    }

    if (category) {
      const [cat] = await db
        .select({ id: categories.id })
        .from(categories)
        .where(ilike(categories.slug, category))
        .limit(1);
      if (cat) conditions.push(eq(posts.categoryId, cat.id));
      else return paginated([], 0, page, limit);
    }

    if (author) {
      const [usr] = await db
        .select({ id: users.id })
        .from(users)
        .where(ilike(users.username, author))
        .limit(1);
      if (usr) conditions.push(eq(posts.authorId, usr.id));
      else return paginated([], 0, page, limit);
    }

    // Tag filter via subquery
    if (tag) {
      const [tg] = await db
        .select({ id: tags.id })
        .from(tags)
        .where(ilike(tags.slug, tag))
        .limit(1);
      if (tg) {
        const postIdsWithTag = await db
          .select({ postId: postTags.postId })
          .from(postTags)
          .where(eq(postTags.tagId, tg.id));
        const ids = postIdsWithTag.map((r) => r.postId);
        if (ids.length === 0) return paginated([], 0, page, limit);
        conditions.push(inArray(posts.id, ids));
      } else {
        return paginated([], 0, page, limit);
      }
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    // Order
    const orderBy =
      sort === "oldest"
        ? asc(posts.createdAt)
        : sort === "popular"
        ? desc(posts.viewCount)
        : desc(posts.createdAt);

    // Total count
    const [{ total }] = await db
      .select({ total: count() })
      .from(posts)
      .where(where);

    // Fetch posts with author + category
    const rows = await db
      .select({
        id: posts.id,
        title: posts.title,
        slug: posts.slug,
        excerpt: posts.excerpt,
        coverImage: posts.coverImage,
        published: posts.published,
        viewCount: posts.viewCount,
        createdAt: posts.createdAt,
        updatedAt: posts.updatedAt,
        author: {
          id: users.id,
          username: users.username,
          email: users.email,
        },
        category: {
          id: categories.id,
          name: categories.name,
          slug: categories.slug,
        },
      })
      .from(posts)
      .leftJoin(users, eq(posts.authorId, users.id))
      .leftJoin(categories, eq(posts.categoryId, categories.id))
      .where(where)
      .orderBy(orderBy)
      .limit(limit)
      .offset(offset);

    // Fetch tags for these posts
    const postIds = rows.map((r) => r.id);
    const tagRows =
      postIds.length > 0
        ? await db
            .select({
              postId: postTags.postId,
              tagId: tags.id,
              tagName: tags.name,
              tagSlug: tags.slug,
            })
            .from(postTags)
            .leftJoin(tags, eq(postTags.tagId, tags.id))
            .where(inArray(postTags.postId, postIds))
        : [];

    const tagsByPost = tagRows.reduce<Record<number, { id: number; name: string; slug: string }[]>>(
      (acc, tr) => {
        if (!acc[tr.postId]) acc[tr.postId] = [];
        if (tr.tagId && tr.tagName && tr.tagSlug) {
          acc[tr.postId].push({ id: tr.tagId, name: tr.tagName, slug: tr.tagSlug });
        }
        return acc;
      },
      {}
    );

    const items = rows.map((r) => ({ ...r, tags: tagsByPost[r.id] ?? [] }));

    return paginated(items, Number(total), page, limit);
  } catch (err) {
    console.error("[GET /api/posts]", err);
    return serverError();
  }
}

// ─── POST /api/posts ──────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const auth = authenticate(req);
    if (auth.error) return auth.error;

    const body = await req.json();
    const parsed = createPostSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const { title, content, excerpt, cover_image, published, category_id, tags: tagNames } =
      parsed.data;

    // Generate unique slug
    let slug = slugify(title);
    const existing = await db
      .select({ id: posts.id })
      .from(posts)
      .where(eq(posts.slug, slug))
      .limit(1);
    if (existing.length > 0) {
      slug = uniqueSlug(title, Date.now());
    }

    const [post] = await db
      .insert(posts)
      .values({
        title,
        slug,
        content,
        excerpt: excerpt ?? null,
        coverImage: cover_image ?? null,
        published: published ?? false,
        authorId: auth.user.sub,
        categoryId: category_id ?? null,
      })
      .returning();

    // Handle tags
    if (tagNames && tagNames.length > 0) {
      for (const tagName of tagNames) {
        const tagSlug = slugify(tagName);
        let [tag] = await db.select().from(tags).where(eq(tags.slug, tagSlug)).limit(1);
        if (!tag) {
          [tag] = await db.insert(tags).values({ name: tagName, slug: tagSlug }).returning();
        }
        await db.insert(postTags).values({ postId: post.id, tagId: tag.id }).onConflictDoNothing();
      }
    }

    // Fetch full post with relations
    const fullPost = await getPostById(post.id);
    return created(fullPost);
  } catch (err) {
    console.error("[POST /api/posts]", err);
    return serverError();
  }
}

// ─── Shared helper ────────────────────────────────────────────────────────────
export async function getPostById(postId: number) {
  const [row] = await db
    .select({
      id: posts.id,
      title: posts.title,
      slug: posts.slug,
      content: posts.content,
      excerpt: posts.excerpt,
      coverImage: posts.coverImage,
      published: posts.published,
      viewCount: posts.viewCount,
      createdAt: posts.createdAt,
      updatedAt: posts.updatedAt,
      author: {
        id: users.id,
        username: users.username,
        email: users.email,
        bio: users.bio,
      },
      category: {
        id: categories.id,
        name: categories.name,
        slug: categories.slug,
      },
    })
    .from(posts)
    .leftJoin(users, eq(posts.authorId, users.id))
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .where(eq(posts.id, postId));

  if (!row) return null;

  const tagRows = await db
    .select({ id: tags.id, name: tags.name, slug: tags.slug })
    .from(postTags)
    .leftJoin(tags, eq(postTags.tagId, tags.id))
    .where(eq(postTags.postId, postId));

  return { ...row, tags: tagRows.filter((t) => t.id !== null) };
}
