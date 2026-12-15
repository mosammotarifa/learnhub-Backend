
import { z } from "zod";

export const createCourseSchema = z
  .object({
    categoryId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid category ID"),

    title: z.string().trim().min(5, "Title must be at least 5 characters").max(120),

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

    price: z.number().positive("Price must be greater than zero"),

    duration: z.number().int().positive("Duration must be greater than zero"),
  })
  .strict();

export type CreateCourseInput = z.infer<typeof createCourseSchema>;
