import { z } from "zod";
import { paginationQueryFields } from "../utils/pagination.js";

export const addToWishlistSchema = z
  .object({
    courseId: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid course ID"),
  })
  .strict();

export const wishlistQuerySchema = z.object(paginationQueryFields).strict();

export type AddToWishlistInput = z.infer<typeof addToWishlistSchema>;
export type WishlistQueryInput = z.infer<typeof wishlistQuerySchema>;
