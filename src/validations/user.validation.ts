
import { z } from "zod";

export const updateUserSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(80, "Name cannot exceed 80 characters")
      .optional(),

    image: z
      .url("Please provide a valid image URL")
      .nullable()
      .optional(),
  })
  .strict()
  .refine(
    (data) => data.name !== undefined || data.image !== undefined,
    {
      message: "At least one field is required",
    },
  );

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
