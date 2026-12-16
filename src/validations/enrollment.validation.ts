import { z } from "zod";
import { paginationQueryFields } from "../utils/pagination.js";

export const enrollmentQuerySchema = z
  .object({
    ...paginationQueryFields,
    status: z.enum(["active", "refunded"]).optional(),
  })
  .strict();

export type EnrollmentQueryInput = z.infer<typeof enrollmentQuerySchema>;
