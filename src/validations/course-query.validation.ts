import { z } from "zod";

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

    page: z.coerce.number().int().min(1).default(1),

    limit: z.coerce.number().int().min(1).max(50).default(10),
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