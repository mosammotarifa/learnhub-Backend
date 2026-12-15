
import { z } from "zod";

export const createCheckoutSchema = z
  .object({
    courseId: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid course ID"),
  })
  .strict();

export type CreateCheckoutInput = z.infer<
  typeof createCheckoutSchema
>;
