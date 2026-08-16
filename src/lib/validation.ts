import { z } from "zod";

// ─── Auth Schemas ─────────────────────────────────────────────────────────────
export const registerSchema = z.object({
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(50, "Username must be at most 50 characters")
    .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
  email: z.string().email("Invalid email address").max(255),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password too long")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
  bio: z.string().max(500, "Bio must be at most 500 characters").optional(),
});

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const refreshSchema = z.object({
  refresh_token: z.string().min(1, "Refresh token is required"),
});

// ─── Post Schemas ─────────────────────────────────────────────────────────────
export const createPostSchema = z.object({
  title: z
    .string()
    .min(3, "Title must be at least 3 characters")
    .max(255, "Title must be at most 255 characters"),
  content: z.string().min(10, "Content must be at least 10 characters"),
  excerpt: z.string().max(500, "Excerpt must be at most 500 characters").optional(),
  cover_image: z.string().url("Invalid URL").optional().or(z.literal("")),
  published: z.boolean().default(false),
  category_id: z.number().int().positive().optional().nullable(),
  tags: z.array(z.string().max(50)).max(10, "Maximum 10 tags allowed").optional(),
});

export const updatePostSchema = createPostSchema.partial();

export const postQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().max(200).optional(),
  category: z.string().optional(),
  tag: z.string().optional(),
  author: z.string().optional(),
  published: z.enum(["true", "false"]).optional(),
  sort: z.enum(["newest", "oldest", "popular"]).default("newest"),
});

// ─── Category Schemas ─────────────────────────────────────────────────────────
export const createCategorySchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(500).optional(),
});

export const updateCategorySchema = createCategorySchema.partial();

// ─── Comment Schemas ──────────────────────────────────────────────────────────
export const createCommentSchema = z.object({
  content: z.string().min(1, "Comment cannot be empty").max(2000),
  parent_id: z.number().int().positive().optional().nullable(),
});

export const updateCommentSchema = z.object({
  content: z.string().min(1).max(2000),
});

// ─── Profile Schemas ──────────────────────────────────────────────────────────
export const updateProfileSchema = z.object({
  username: z
    .string()
    .min(3)
    .max(50)
    .regex(/^[a-zA-Z0-9_]+$/)
    .optional(),
  bio: z.string().max(500).optional(),
  currentPassword: z.string().optional(),
  newPassword: z
    .string()
    .min(8)
    .max(128)
    .regex(/[A-Z]/)
    .regex(/[0-9]/)
    .optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreatePostInput = z.infer<typeof createPostSchema>;
export type UpdatePostInput = z.infer<typeof updatePostSchema>;
export type PostQueryInput = z.infer<typeof postQuerySchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type CreateCommentInput = z.infer<typeof createCommentSchema>;
