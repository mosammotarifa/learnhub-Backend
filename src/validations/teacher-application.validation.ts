import { z } from "zod";
import {
  emptyOrAllToUndefined,
  paginationQueryFields,
} from "../utils/pagination.js";

export const createTeacherApplicationSchema = z
  .object({
    bio: z
      .string()
      .trim()
      .min(30, "Bio must be at least 30 characters")
      .max(1000, "Bio cannot exceed 1000 characters"),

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
      .min(10, "Qualifications must be at least 10 characters")
      .max(1000, "Qualifications cannot exceed 1000 characters"),
  })
  .strict();

export type CreateTeacherApplicationInput = z.infer<
  typeof createTeacherApplicationSchema
>;
export const reviewTeacherApplicationSchema = z.discriminatedUnion(
  "status",
  [
    z.object({
      status: z.literal("approved"),
    }).strict(),

    z.object({
      status: z.literal("rejected"),
      rejectionReason: z
        .string()
        .trim()
        .min(10, "Rejection reason must be at least 10 characters")
        .max(500, "Rejection reason cannot exceed 500 characters"),
    }).strict(),
  ],
);

export type ReviewTeacherApplicationInput = z.infer<
  typeof reviewTeacherApplicationSchema
>;

export const teacherApplicationQuerySchema = z.object({
  ...paginationQueryFields,
  status: z.preprocess(
    emptyOrAllToUndefined,
    z.enum(["pending", "approved", "rejected"]).optional(),
  ),
});

export type TeacherApplicationQueryInput = z.infer<
  typeof teacherApplicationQuerySchema
>;