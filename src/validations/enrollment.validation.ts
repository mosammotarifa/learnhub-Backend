import { z } from "zod";
import {
  emptyOrAllToUndefined,
  paginationQueryFields,
} from "../utils/pagination.js";

export const enrollmentQuerySchema = z.object({
  ...paginationQueryFields,
  status: z.preprocess(
    emptyOrAllToUndefined,
    z.enum(["active", "refunded"]).optional(),
  ),
});

export type EnrollmentQueryInput = z.infer<typeof enrollmentQuerySchema>;
