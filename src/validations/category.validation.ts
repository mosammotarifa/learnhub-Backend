import { z } from "zod";
import {
  emptyToUndefined,
  paginationQueryFields,
} from "../utils/pagination.js";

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

export const categoryQuerySchema = z.object({
  ...paginationQueryFields,
  status: z.preprocess(
    emptyToUndefined,
    z.enum(["active", "inactive", "all"]).default("active"),
  ),
});

export type CategoryQueryInput = z.infer<typeof categoryQuerySchema>;
