
import { z } from "zod";
import {
  emptyOrAllToUndefined,
  paginationQueryFields,
} from "../utils/pagination.js";

export const createCheckoutSchema = z
  .object({
    courseId: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid course ID"),
  })
  .strict();
export const paymentQuerySchema = z.object({
  ...paginationQueryFields,
  status: z.preprocess(
    emptyOrAllToUndefined,
    z.enum(["pending", "succeeded", "failed", "refunded"]).optional(),
  ),
});
export type CreateCheckoutInput = z.infer<
  typeof createCheckoutSchema
>;
