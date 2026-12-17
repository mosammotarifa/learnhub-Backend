import { z } from "zod";
import {
  emptyToUndefined,
  paginationQueryFields,
} from "../utils/pagination.js";

export const createReviewSchema = z
  .object({
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().min(10).max(1000),
  })
  .strict();

export const updateReviewSchema = z
  .object({
    rating: z.number().int().min(1).max(5).optional(),
    comment: z.string().trim().min(10).max(1000).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });
export const reviewQuerySchema = z.object({
  ...paginationQueryFields,
  sort: z.preprocess(
    emptyToUndefined,
    z
      .enum(["newest", "oldest", "highest-rating", "lowest-rating"])
      .default("newest"),
  ),
});