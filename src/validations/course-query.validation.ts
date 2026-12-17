import { z } from "zod";
import {
  emptyOrAllToUndefined,
  emptyToUndefined,
  paginationQueryFields,
} from "../utils/pagination.js";

const courseStatusSchema = z.enum([
  "draft",
  "pending",
  "approved",
  "rejected",
  "published",
  "archived",
]);

const courseSortSchema = z
  .enum(["newest", "oldest", "price-low", "price-high"])
  .default("newest");

const optionalObjectIdSchema = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid category ID")
    .optional(),
);

const optionalSearchSchema = z.preprocess(
  emptyToUndefined,
  z.string().trim().max(100).optional(),
);

export const courseQuerySchema = z
  .object({
    search: optionalSearchSchema,

    categoryId: optionalObjectIdSchema,

    level: z.preprocess(
      emptyOrAllToUndefined,
      z.enum(["beginner", "intermediate", "advanced"]).optional(),
    ),

    minPrice: z.preprocess(
      emptyToUndefined,
      z.coerce.number().min(0).optional(),
    ),

    maxPrice: z.preprocess(
      emptyToUndefined,
      z.coerce.number().min(0).optional(),
    ),

    sort: z.preprocess(emptyToUndefined, courseSortSchema),

    ...paginationQueryFields,
  })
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

export const teacherCourseQuerySchema = z.object({
  ...paginationQueryFields,
  status: z.preprocess(emptyOrAllToUndefined, courseStatusSchema.optional()),
  categoryId: optionalObjectIdSchema,
  sort: z.preprocess(emptyToUndefined, courseSortSchema),
  search: optionalSearchSchema,
});

export const adminCourseQuerySchema = z.object({
  ...paginationQueryFields,
  status: z.preprocess(emptyOrAllToUndefined, courseStatusSchema.optional()),
  categoryId: optionalObjectIdSchema,
  sort: z.preprocess(emptyToUndefined, courseSortSchema),
  search: optionalSearchSchema,
});

export type TeacherCourseQueryInput = z.infer<typeof teacherCourseQuerySchema>;
export type AdminCourseQueryInput = z.infer<typeof adminCourseQuerySchema>;
