import { z } from "zod";

export const updateLessonProgressSchema = z
  .object({
    isCompleted: z.boolean(),
  })
  .strict();