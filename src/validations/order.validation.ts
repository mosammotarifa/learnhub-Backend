
import { z } from "zod";
import {
  emptyOrAllToUndefined,
  paginationQueryFields,
} from "../utils/pagination.js";

export const orderIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid order ID");

export const orderQuerySchema = z.object({
  ...paginationQueryFields,
  status: z.preprocess(
    emptyOrAllToUndefined,
    z.enum(["pending", "completed", "failed", "refunded"]).optional(),
  ),
});

export type OrderIdInput = z.infer<typeof orderIdSchema>;
export type OrderQueryInput = z.infer<typeof orderQuerySchema>;
