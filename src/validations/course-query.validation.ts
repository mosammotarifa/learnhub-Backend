import { z } from "zod";
import { paginationQueryFields } from "../utils/pagination.js";

export const courseQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),

    categoryId: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid category ID")
      .optional(),

    level: z.enum(["beginner", "intermediate", "advanced"]).optional(),

    minPrice: z.coerce.number().min(0).optional(),

    maxPrice: z.coerce.number().min(0).optional(),

    sort: z
      .enum(["newest", "oldest", "price-low", "price-high"])
      .default("newest"),

    ...paginationQueryFields,
  })
  .strict()
  .refine(
    (data) =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.minPrice <= data.maxPrice,
    {
      message: "Minimum price cannot exceed maximum price",
      path: ["minPrice"],
    },
  );

export type CourseQueryInput = z.infer<typeof courseQuerySchema>;

export const teacherCourseQuerySchema = z
  .object({
    ...paginationQueryFields,
    status: z
      .enum([
        "draft",
        "pending",
        "approved",
        "rejected",
        "published",
        "archived",
      ])
      .optional(),
    search: z.string().trim().max(100).optional(),
  })
  .strict();

export const adminCourseQuerySchema = z
  .object({
    ...paginationQueryFields,
    status: z
      .enum([
        "draft",
        "pending",
        "approved",
        "rejected",
        "published",
        "archived",
      ])
      .optional(),
    categoryId: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid category ID")
      .optional(),
    search: z.string().trim().max(100).optional(),
  })
  .strict();

export type TeacherCourseQueryInput = z.infer<typeof teacherCourseQuerySchema>;
export type AdminCourseQueryInput = z.infer<typeof adminCourseQuerySchema>;