
import { z } from "zod";

export const createCheckoutSchema = z
  .object({
    courseId: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid course ID"),
  })
  .strict();
export const paymentQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z
    .enum(["pending", "succeeded", "failed", "refunded"])
    .optional(),
}).strict();
export type CreateCheckoutInput = z.infer<
  typeof createCheckoutSchema
>;
