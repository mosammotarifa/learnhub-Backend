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

    phone: z
      .preprocess(
        (value) =>
          typeof value === "string" && value.trim() === "" ? null : value,
        z
          .string()
          .trim()
          .min(7, "Phone number must be at least 7 characters")
          .max(20, "Phone number cannot exceed 20 characters")
          .regex(/^[+]?[0-9\s()-]+$/, "Please provide a valid phone number")
          .nullable(),
      )
      .optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.name !== undefined ||
      data.image !== undefined ||
      data.phone !== undefined,
    {
      message: "At least one field is required",
    },
  );

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
