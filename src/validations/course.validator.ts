import { z } from "zod";

export const createCourseSchema = z
  .object({
    categoryId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid category ID"),

    title: z.string().trim().min(5).max(120),

    slug: z
      .string()
      .trim()
      .min(5)
      .max(150)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid course slug"),

    subtitle: z.string().trim().min(10).max(200),

    description: z.string().trim().min(50).max(5000),

    thumbnail: z.url("Please provide a valid thumbnail URL"),

    language: z.string().trim().min(2).max(50),

    level: z.enum(["beginner", "intermediate", "advanced"]),

    requirements: z
      .array(z.string().trim().min(3).max(200))
      .min(1)
      .max(10),

    learningOutcomes: z
      .array(z.string().trim().min(3).max(200))
      .min(1)
      .max(15),

    price: z.number().positive("Price must be greater than zero"),

    duration: z.number().int().positive("Duration must be greater than zero"),
  })
  .strict();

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
    requirements: z.array(z.string().trim().min(3).max(200)).min(1).max(10).optional(),
    learningOutcomes: z.array(z.string().trim().min(3).max(200)).min(1).max(15).optional(),
    price: z.number().positive().optional(),
    duration: z.number().int().positive().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export type CreateCourseInput = z.infer<typeof createCourseSchema>;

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
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;