import { z } from "zod";
import {
  emptyOrAllToUndefined,
  emptyToUndefined,
  paginationQueryFields,
} from "../utils/pagination.js";

const optionalUrlSchema = z
  .preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? null : value,
    z.url("Please provide a valid URL").nullable(),
  )
  .optional();

const socialLinksSchema = z
  .object({
    website: optionalUrlSchema,
    linkedin: optionalUrlSchema,
    github: optionalUrlSchema,
    youtube: optionalUrlSchema,
  })
  .strict();

export const createTeacherProfileSchema = z
  .object({
    headline: z
      .string()
      .trim()
      .min(5, "Headline must be at least 5 characters")
      .max(120, "Headline cannot exceed 120 characters"),

    bio: z
      .string()
      .trim()
      .min(30, "Bio must be at least 30 characters")
      .max(2000, "Bio cannot exceed 2000 characters"),

    expertise: z
      .array(z.string().trim().min(2).max(50))
      .min(1, "At least one expertise is required")
      .max(10, "You can add up to 10 expertise areas"),

    experienceYears: z
      .number()
      .int()
      .min(0, "Experience cannot be negative")
      .max(60, "Experience cannot exceed 60 years"),

    qualifications: z
      .string()
      .trim()
      .min(5, "Qualifications must be at least 5 characters")
      .max(1000, "Qualifications cannot exceed 1000 characters"),

    socialLinks: socialLinksSchema.optional(),
  })
  .strict();

export const updateTeacherProfileSchema = z
  .object({
    headline: z.string().trim().min(5).max(120).optional(),
    bio: z.string().trim().min(30).max(2000).optional(),
    expertise: z
      .array(z.string().trim().min(2).max(50))
      .min(1)
      .max(10)
      .optional(),
    experienceYears: z.number().int().min(0).max(60).optional(),
    qualifications: z.string().trim().min(5).max(1000).optional(),
    socialLinks: socialLinksSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

export const reviewTeacherProfileSchema = z.discriminatedUnion("status", [
  z
    .object({
      status: z.literal("approved"),
    })
    .strict(),

  z
    .object({
      status: z.literal("rejected"),
      rejectionReason: z
        .string()
        .trim()
        .min(10, "Rejection reason must be at least 10 characters")
        .max(500, "Rejection reason cannot exceed 500 characters"),
    })
    .strict(),
]);

export const teacherProfileQuerySchema = z.object({
  ...paginationQueryFields,
  status: z.preprocess(
    emptyOrAllToUndefined,
    z.enum(["draft", "pending", "approved", "rejected"]).optional(),
  ),
  search: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(100).optional(),
  ),
});

export type CreateTeacherProfileInput = z.infer<
  typeof createTeacherProfileSchema
>;
export type UpdateTeacherProfileInput = z.infer<
  typeof updateTeacherProfileSchema
>;
export type ReviewTeacherProfileInput = z.infer<
  typeof reviewTeacherProfileSchema
>;
export type TeacherProfileQueryInput = z.infer<
  typeof teacherProfileQuerySchema
>;
