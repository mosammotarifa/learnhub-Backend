import { z } from "zod";

export const createCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Category name must be at least 2 characters")
      .max(80, "Category name cannot exceed 80 characters"),

    slug: z
      .string()
      .trim()
      .min(2, "Slug must be at least 2 characters")
      .max(100, "Slug cannot exceed 100 characters")
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Slug must contain lowercase letters, numbers, and hyphens only",
      ),

    description: z
      .string()
      .trim()
      .min(10, "Description must be at least 10 characters")
      .max(500, "Description cannot exceed 500 characters"),
  })
  .strict();

export const updateCategorySchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),

    slug: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .optional(),

    description: z.string().trim().min(10).max(500).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export const updateCategoryStatusSchema = z
  .object({
    status: z.enum(["active", "inactive"]),
  })
  .strict();

export type UpdateCategoryStatusInput = z.infer<
  typeof updateCategoryStatusSchema
>;

export const updateCourseSchema = z
  .object({
    categoryId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),

    title: z.string().trim().min(5).max(120).optional(),

    slug: z
      .string()
      .trim()
      .min(5)
      .max(150)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .optional(),

    subtitle: z.string().trim().min(10).max(200).optional(),

    description: z.string().trim().min(50).max(5000).optional(),

    thumbnail: z.url().optional(),

    language: z.string().trim().min(2).max(50).optional(),

    level: z.enum(["beginner", "intermediate", "advanced"]).optional(),

    price: z.number().positive().optional(),

    duration: z.number().int().positive().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;

export const reviewCourseSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("approved"),
  }).strict(),

  z.object({
    status: z.literal("rejected"),
    rejectionReason: z.string().trim().min(10).max(500),
  }).strict(),
]);

export type ReviewCourseInput = z.infer<typeof reviewCourseSchema>;
