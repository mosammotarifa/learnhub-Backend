import { z } from "zod";

export const createLessonSchema = z
  .object({
    title: z.string().trim().min(3).max(150),
    type: z.enum(["lesson", "lecture"]),
    description: z.string().trim().min(10).max(500),
    content: z.string().trim().min(20).max(50000),
    duration: z.number().int().positive(),
    order: z.number().int().min(1),
  })
  .strict();

export const updateLessonSchema = z
  .object({
    title: z.string().trim().min(3).max(150).optional(),
    type: z.enum(["lesson", "lecture"]).optional(),
    description: z.string().trim().min(10).max(500).optional(),
    content: z.string().trim().min(20).max(50000).optional(),
    duration: z.number().int().positive().optional(),
    order: z.number().int().min(1).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });