
import { z } from "zod";

export const createSectionSchema = z
  .object({
    title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),

    description: z.string().trim().min(10).max(1000),

    order: z.number().int().min(1, "Order must start from 1"),
  })
  .strict();

export const updateSectionSchema = z
  .object({
    title: z.string().trim().min(3).max(120).optional(),

    description: z.string().trim().min(10).max(1000).optional(),

    order: z.number().int().min(1).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

export type CreateSectionInput = z.infer<typeof createSectionSchema>;
export type UpdateSectionInput = z.infer<typeof updateSectionSchema>;
